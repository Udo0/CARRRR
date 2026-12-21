using System;
using System.Collections.Generic;
using Carrr.Infrastructure.Persistence.Models;
using Microsoft.EntityFrameworkCore;

namespace Carrr.Infrastructure.Persistence;

public partial class CarrrDbContext : DbContext
{
    public CarrrDbContext(DbContextOptions<CarrrDbContext> options)
        : base(options)
    {
    }

    public virtual DbSet<Driver> Drivers { get; set; }

    public virtual DbSet<DriverAssignment> DriverAssignments { get; set; }

    public virtual DbSet<DriverManualTransaction> DriverManualTransactions { get; set; }

    public virtual DbSet<DriverPayment> DriverPayments { get; set; }

    public virtual DbSet<DriverRefund> DriverRefunds { get; set; }

    public virtual DbSet<Owner> Owners { get; set; }

    public virtual DbSet<RentalAgreement> RentalAgreements { get; set; }

    public virtual DbSet<Vehicle> Vehicles { get; set; }

    public virtual DbSet<VehicleDailyRecord> VehicleDailyRecords { get; set; }

    public virtual DbSet<ExpenseRequestLog> ExpenseRequests { get; set; }

    public virtual DbSet<VehicleExpense> VehicleExpenses { get; set; }

    public virtual DbSet<VehicleExpenseAllocation> VehicleExpenseAllocations { get; set; }

    public virtual DbSet<VehicleExpensePayment> VehicleExpensePayments { get; set; }

    public virtual DbSet<VehicleReserveRate> VehicleReserveRates { get; set; }

    public virtual DbSet<VehicleReserveTransaction> VehicleReserveTransactions { get; set; }

    public virtual DbSet<VwDailyVehiclePerformance> VwDailyVehiclePerformances { get; set; }

    public virtual DbSet<VwDriverManualBalance> VwDriverManualBalances { get; set; }

    public virtual DbSet<VwFleetDashboard> VwFleetDashboards { get; set; }

    public virtual DbSet<VwMonthlyDriverKpi> VwMonthlyDriverKpis { get; set; }

    public virtual DbSet<VwMonthlyDriverPerformance> VwMonthlyDriverPerformances { get; set; }

    public virtual DbSet<VwMonthlyVehicleExpense> VwMonthlyVehicleExpenses { get; set; }

    public virtual DbSet<VwMonthlyVehicleFinancial> VwMonthlyVehicleFinancials { get; set; }

    public virtual DbSet<VwVehicleMaintenanceHistory> VwVehicleMaintenanceHistories { get; set; }

    public virtual DbSet<VwWeeklyDriverKpi> VwWeeklyDriverKpis { get; set; }

    public virtual DbSet<VwWeeklyDriverPerformance> VwWeeklyDriverPerformances { get; set; }

    protected override void OnModelCreating(ModelBuilder modelBuilder)
    {
        modelBuilder.Entity<Driver>(entity =>
        {
            entity.Property(e => e.DriverId).HasColumnName("DriverID");
            entity.Property(e => e.Address).HasMaxLength(250);
            entity.Property(e => e.EmergencyContact)
                .HasMaxLength(20)
                .IsUnicode(false);
            entity.Property(e => e.FullName).HasMaxLength(100);
            entity.Property(e => e.LicenseNumber)
                .HasMaxLength(50)
                .IsUnicode(false);
            entity.Property(e => e.MobileNumber)
                .HasMaxLength(20)
                .IsUnicode(false);
            entity.Property(e => e.NationalId)
                .HasMaxLength(20)
                .IsUnicode(false)
                .HasColumnName("NationalID");
        });

        modelBuilder.Entity<DriverAssignment>(entity =>
        {
            entity.HasKey(e => e.AssignmentId);

            entity.ToTable(tb =>
                {
                    tb.HasTrigger("trg_DriverAssignments_NoOverlap");
                    tb.HasTrigger("trg_DriverAssignments_ProtectDailyRecords");
                });

            entity.HasIndex(e => e.VehicleId, "UX_One_Active_Driver_Per_Vehicle")
                .IsUnique()
                .HasFilter("([EndDateTime] IS NULL)");

            entity.Property(e => e.AssignmentId).HasColumnName("AssignmentID");
            entity.Property(e => e.DriverId).HasColumnName("DriverID");
            entity.Property(e => e.VehicleId).HasColumnName("VehicleID");

            entity.HasOne(d => d.Driver).WithMany(p => p.DriverAssignments)
                .HasForeignKey(d => d.DriverId)
                .OnDelete(DeleteBehavior.ClientSetNull)
                .HasConstraintName("FK_Assignments_Drivers");

            entity.HasOne(d => d.Vehicle).WithMany(p => p.DriverAssignments)
                .HasForeignKey(d => d.VehicleId)
                .OnDelete(DeleteBehavior.ClientSetNull)
                .HasConstraintName("FK_Assignments_Vehicles");
        });

        modelBuilder.Entity<DriverManualTransaction>(entity =>
        {
            entity.HasKey(e => e.TransactionId);

            entity.ToTable(tb => tb.HasTrigger("trg_DriverManualTransactions_ProtectLedger"));

            entity.Property(e => e.TransactionId).HasColumnName("TransactionID");
            entity.Property(e => e.Amount).HasColumnType("decimal(10, 2)");
            entity.Property(e => e.CreatedAt).HasDefaultValueSql("(sysdatetime())", "DF_DriverManualTransactions_CreatedAt");
            entity.Property(e => e.DriverId).HasColumnName("DriverID");
            entity.Property(e => e.Notes).HasMaxLength(1000);
            entity.Property(e => e.Reason).HasMaxLength(200);
            entity.Property(e => e.SourceDailyRecordId).HasColumnName("SourceDailyRecordID");
            entity.Property(e => e.SourceType).HasMaxLength(30);
            entity.Property(e => e.TransactionType).HasMaxLength(30);
            entity.Property(e => e.RequestId)
    .HasColumnName("RequestID");

entity.Property(e => e.OperationType)
    .HasMaxLength(30);

entity.Property(e => e.PaymentMethod)
    .HasMaxLength(40);

entity.HasIndex(
    e => e.RequestId,
    "UX_DriverManualTransactions_RequestID")
    .IsUnique()
    .HasFilter("[RequestID] IS NOT NULL");

entity.HasIndex(
    e => e.DriverId,
    "IX_DriverManualTransactions_DriverID")
    .IncludeProperties(e => new
    {
        e.TransactionType,
        e.Amount
    });
            entity.HasOne(d => d.Driver).WithMany(p => p.DriverManualTransactions)
                .HasForeignKey(d => d.DriverId)
                .OnDelete(DeleteBehavior.ClientSetNull)
                .HasConstraintName("FK_DriverManualTransactions_Drivers");

            entity.HasOne(d => d.SourceDailyRecord).WithMany(p => p.DriverManualTransactions)
                .HasForeignKey(d => d.SourceDailyRecordId)
                .HasConstraintName("FK_DriverManualTransactions_DailyRecord");
        });

        modelBuilder.Entity<DriverPayment>(entity =>
        {
            entity.HasKey(e => e.PaymentId);

            entity.Property(e => e.PaymentId).HasColumnName("PaymentID");
            entity.Property(e => e.Amount).HasColumnType("decimal(10, 2)");
            entity.Property(e => e.CreatedAt).HasDefaultValueSql("(sysdatetime())", "DF_DriverPayments_CreatedAt");
            entity.Property(e => e.DriverId).HasColumnName("DriverID");
            entity.Property(e => e.Notes).HasMaxLength(250);
            entity.Property(e => e.PaymentMethod).HasMaxLength(40);

            entity.HasOne(d => d.Driver).WithMany(p => p.DriverPayments)
                .HasForeignKey(d => d.DriverId)
                .OnDelete(DeleteBehavior.ClientSetNull)
                .HasConstraintName("FK_DriverPayments_Drivers");
        });

        modelBuilder.Entity<DriverRefund>(entity =>
        {
            entity.HasKey(e => e.RefundId);

            entity.Property(e => e.RefundId).HasColumnName("RefundID");
            entity.Property(e => e.Amount).HasColumnType("decimal(10, 2)");
            entity.Property(e => e.CreatedAt).HasDefaultValueSql("(sysdatetime())", "DF_DriverRefunds_CreatedAt");
            entity.Property(e => e.DriverId).HasColumnName("DriverID");
            entity.Property(e => e.Notes).HasMaxLength(500);
            entity.Property(e => e.RefundMethod).HasMaxLength(40);

            entity.HasOne(d => d.Driver).WithMany(p => p.DriverRefunds)
                .HasForeignKey(d => d.DriverId)
                .OnDelete(DeleteBehavior.ClientSetNull)
                .HasConstraintName("FK_DriverRefunds_Drivers");
        });

        modelBuilder.Entity<Owner>(entity =>
        {
            entity.Property(e => e.OwnerId).HasColumnName("OwnerID");
            entity.Property(e => e.Address).HasMaxLength(250);
            entity.Property(e => e.FullName).HasMaxLength(100);
            entity.Property(e => e.MobileNumber)
                .HasMaxLength(20)
                .IsUnicode(false);
            entity.Property(e => e.NationalId)
                .HasMaxLength(20)
                .IsUnicode(false)
                .HasColumnName("NationalID");
        });

        modelBuilder.Entity<RentalAgreement>(entity =>
        {
            entity.HasKey(e => e.AgreementId);

            entity.ToTable(tb =>
                {
                    tb.HasTrigger("trg_RentalAgreements_NoOverlap");
                    tb.HasTrigger("trg_RentalAgreements_ProtectDailyRecords");
                });

            entity.HasIndex(e => e.AssignmentId, "UX_One_Active_RentalAgreement")
                .IsUnique()
                .HasFilter("([EndDate] IS NULL)");

            entity.Property(e => e.AgreementId).HasColumnName("AgreementID");
            entity.Property(e => e.AssignmentId).HasColumnName("AssignmentID");
            entity.Property(e => e.DailyRent).HasColumnType("decimal(10, 2)");
            entity.Property(e => e.Notes).HasMaxLength(250);
            entity.Property(e => e.WeeklyOffDay).HasMaxLength(10);

            entity.HasOne(d => d.Assignment).WithMany(p => p.RentalAgreements)
                .HasForeignKey(d => d.AssignmentId)
                .OnDelete(DeleteBehavior.ClientSetNull)
                .HasConstraintName("FK_RentalAgreements_Assignments");
        });

        modelBuilder.Entity<Vehicle>(entity =>
        {
            entity.HasIndex(e => e.OwnerId, "IX_Vehicles_OwnerID");

            entity.HasIndex(e => e.ChassisNumber, "UQ_Vehicles_ChassisNumber").IsUnique();

            entity.HasIndex(e => e.EngineNumber, "UQ_Vehicles_EngineNumber").IsUnique();

            entity.HasIndex(e => e.LicensePlate, "UQ_Vehicles_LicensePlate").IsUnique();

            entity.Property(e => e.VehicleId).HasColumnName("VehicleID");
            entity.Property(e => e.Brand).HasMaxLength(50);
            entity.Property(e => e.ChassisNumber)
                .HasMaxLength(50)
                .IsUnicode(false);
            entity.Property(e => e.EngineNumber)
                .HasMaxLength(50)
                .IsUnicode(false);
            entity.Property(e => e.LicensePlate).HasMaxLength(30);
            entity.Property(e => e.Model).HasMaxLength(50);
            entity.Property(e => e.OwnerId).HasColumnName("OwnerID");
            entity.Property(e => e.OwnershipType)
                .HasMaxLength(20)
                .IsUnicode(false);

            entity.HasOne(d => d.Owner).WithMany(p => p.Vehicles)
                .HasForeignKey(d => d.OwnerId)
                .HasConstraintName("FK_Vehicles_Owners");
        });

        modelBuilder.Entity<VehicleDailyRecord>(entity =>
        {
            entity.HasKey(e => e.DailyRecordId);

            entity.ToTable(tb => tb.HasTrigger("trg_VehicleDailyRecords_ReconcileRentShortfall"));

            entity.HasIndex(e => new { e.VehicleId, e.RecordDate }, "UQ_VehicleDailyRecords_Date").IsUnique();

            entity.Property(e => e.DailyRecordId).HasColumnName("DailyRecordID");
            entity.Property(e => e.AgreementId).HasColumnName("AgreementID");
            entity.Property(e => e.AmountPaid).HasColumnType("decimal(10, 2)");
            entity.Property(e => e.CreatedAt).HasDefaultValueSql("(sysdatetime())", "DF_VehicleDailyRecords_CreatedAt");
            entity.Property(e => e.DayStatus).HasMaxLength(20);
            entity.Property(e => e.Notes).HasMaxLength(250);
            entity.Property(e => e.RentDue).HasColumnType("decimal(10, 2)");
            entity.Property(e => e.RentResponsibility)
                .HasMaxLength(20)
                .HasDefaultValue("Driver", "DF_VehicleDailyRecords_RentResponsibility");
            entity.Property(e => e.VehicleId).HasColumnName("VehicleID");

            entity.HasOne(d => d.Agreement).WithMany(p => p.VehicleDailyRecords)
                .HasForeignKey(d => d.AgreementId)
                .HasConstraintName("FK_DailyRecords_Agreements");

            entity.HasOne(d => d.Vehicle).WithMany(p => p.VehicleDailyRecords)
                .HasForeignKey(d => d.VehicleId)
                .OnDelete(DeleteBehavior.ClientSetNull)
                .HasConstraintName("FK_DailyRecords_Vehicles");
        });

        modelBuilder.Entity<ExpenseRequestLog>(entity =>
        {
            entity.ToTable("ExpenseRequests", "dbo");

            entity.HasKey(e => e.RequestId)
                .HasName("PK_ExpenseRequests");

            entity.Property(e => e.RequestId)
                .HasColumnName("RequestID")
                .ValueGeneratedNever();

            entity.Property(e => e.OperationType)
                .HasMaxLength(30)
                .IsRequired();

            entity.Property(e => e.ExpenseId)
                .HasColumnName("ExpenseID");

            entity.Property(e => e.RequestHash)
                .HasColumnType("binary(32)")
                .IsRequired();

            entity.Property(e => e.CreatedAtUtc)
                .HasColumnType("datetime2(3)")
                .HasDefaultValueSql("SYSUTCDATETIME()")
                .ValueGeneratedOnAdd();

            entity.HasIndex(e => new
            {
                e.ExpenseId,
                e.CreatedAtUtc
            })
            .HasDatabaseName("IX_ExpenseRequests_ExpenseID");

            entity.HasOne<VehicleExpense>()
                .WithMany()
                .HasForeignKey(e => e.ExpenseId)
                .OnDelete(DeleteBehavior.NoAction)
                .HasConstraintName(
                    "FK_ExpenseRequests_VehicleExpenses"
                );
        });

        modelBuilder.Entity<VehicleExpense>(entity =>
        {
            entity.HasKey(e => e.ExpenseId);

            entity.ToTable(tb => tb.HasTrigger("trg_VehicleExpenses_ProtectTotal"));

            entity.Property(e => e.ExpenseId).HasColumnName("ExpenseID");
            entity.Property(e => e.CreatedAt).HasDefaultValueSql("(sysdatetime())", "DF_VehicleExpenses_CreatedAt");
            entity.Property(e => e.Description).HasMaxLength(500);
            entity.Property(e => e.ExpenseCategory).HasMaxLength(50);
            entity.Property(e => e.Notes).HasMaxLength(500);
            entity.Property(e => e.TotalAmount).HasColumnType("decimal(10, 2)");
            entity.Property(e => e.VehicleId).HasColumnName("VehicleID");

            entity.HasOne(d => d.Vehicle).WithMany(p => p.VehicleExpenses)
                .HasForeignKey(d => d.VehicleId)
                .OnDelete(DeleteBehavior.ClientSetNull)
                .HasConstraintName("FK_VehicleExpenses_Vehicles");
        });

        modelBuilder.Entity<VehicleExpenseAllocation>(entity =>
        {
            entity.HasKey(e => e.ExpenseAllocationId);

            entity.ToTable(tb => tb.HasTrigger("trg_ExpenseAllocations_ValidateTotal"));

            entity.Property(e => e.ExpenseAllocationId).HasColumnName("ExpenseAllocationID");
            entity.Property(e => e.Amount).HasColumnType("decimal(10, 2)");
            entity.Property(e => e.CreatedAt).HasDefaultValueSql("(sysdatetime())", "DF_VehicleExpenseAllocations_CreatedAt");
            entity.Property(e => e.ExpenseId).HasColumnName("ExpenseID");
            entity.Property(e => e.Notes).HasMaxLength(500);
            entity.Property(e => e.ResponsibleDriverId).HasColumnName("ResponsibleDriverID");
            entity.Property(e => e.ResponsibleOwnerId).HasColumnName("ResponsibleOwnerID");
            entity.Property(e => e.ResponsibleParty).HasMaxLength(20);

            entity.HasOne(d => d.Expense).WithMany(p => p.VehicleExpenseAllocations)
                .HasForeignKey(d => d.ExpenseId)
                .OnDelete(DeleteBehavior.ClientSetNull)
                .HasConstraintName("FK_ExpenseAllocations_Expenses");

            entity.HasOne(d => d.ResponsibleDriver).WithMany(p => p.VehicleExpenseAllocations)
                .HasForeignKey(d => d.ResponsibleDriverId)
                .HasConstraintName("FK_ExpenseAllocations_Drivers");

            entity.HasOne(d => d.ResponsibleOwner).WithMany(p => p.VehicleExpenseAllocations)
                .HasForeignKey(d => d.ResponsibleOwnerId)
                .HasConstraintName("FK_ExpenseAllocations_Owners");
        });

        modelBuilder.Entity<VehicleExpensePayment>(entity =>
        {
            entity.HasKey(e => e.ExpensePaymentId);

            entity.ToTable(tb => tb.HasTrigger("trg_ExpensePayments_ValidateTotal"));

            entity.Property(e => e.ExpensePaymentId).HasColumnName("ExpensePaymentID");
            entity.Property(e => e.Amount).HasColumnType("decimal(10, 2)");
            entity.Property(e => e.CreatedAt).HasDefaultValueSql("(sysdatetime())", "DF_VehicleExpensePayments_CreatedAt");
            entity.Property(e => e.ExpenseId).HasColumnName("ExpenseID");
            entity.Property(e => e.Notes).HasMaxLength(500);
            entity.Property(e => e.PaidByDriverId).HasColumnName("PaidByDriverID");
            entity.Property(e => e.PaidByOwnerId).HasColumnName("PaidByOwnerID");
            entity.Property(e => e.PaidByParty).HasMaxLength(20);
            entity.Property(e => e.PaymentMethod).HasMaxLength(40);

            entity.HasOne(d => d.Expense).WithMany(p => p.VehicleExpensePayments)
                .HasForeignKey(d => d.ExpenseId)
                .OnDelete(DeleteBehavior.ClientSetNull)
                .HasConstraintName("FK_ExpensePayments_Expenses");

            entity.HasOne(d => d.PaidByDriver).WithMany(p => p.VehicleExpensePayments)
                .HasForeignKey(d => d.PaidByDriverId)
                .HasConstraintName("FK_ExpensePayments_Drivers");

            entity.HasOne(d => d.PaidByOwner).WithMany(p => p.VehicleExpensePayments)
                .HasForeignKey(d => d.PaidByOwnerId)
                .HasConstraintName("FK_ExpensePayments_Owners");
        });

        modelBuilder.Entity<VehicleReserveRate>(entity =>
        {
            entity.HasKey(e => e.ReserveRateId);

            entity.Property(e => e.ReserveRateId).HasColumnName("ReserveRateID");
            entity.Property(e => e.CreatedAt).HasDefaultValueSql("(sysdatetime())", "DF_VehicleReserveRates_CreatedAt");
            entity.Property(e => e.DailyReserveAmount).HasColumnType("decimal(10, 2)");
            entity.Property(e => e.VehicleId).HasColumnName("VehicleID");

            entity.HasOne(d => d.Vehicle).WithMany(p => p.VehicleReserveRates)
                .HasForeignKey(d => d.VehicleId)
                .OnDelete(DeleteBehavior.ClientSetNull)
                .HasConstraintName("FK_VehicleReserveRates_Vehicles");
        });

        modelBuilder.Entity<VehicleReserveTransaction>(entity =>
        {
            entity.HasKey(e => e.ReserveTransactionId);

            entity.HasIndex(e => new { e.VehicleId, e.TransactionDate }, "IX_ReserveTransactions_Vehicle_Date");

            entity.HasIndex(e => e.DailyRecordId, "UX_Reserve_Contribution_Per_Day")
                .IsUnique()
                .HasFilter("([TransactionType]=N'Contribution')");

            entity.Property(e => e.ReserveTransactionId).HasColumnName("ReserveTransactionID");
            entity.Property(e => e.Amount).HasColumnType("decimal(10, 2)");
            entity.Property(e => e.CreatedAt).HasDefaultValueSql("(sysdatetime())", "DF_VehicleReserveTransactions_CreatedAt");
            entity.Property(e => e.DailyRecordId).HasColumnName("DailyRecordID");
            entity.Property(e => e.ExpenseId).HasColumnName("ExpenseID");
            entity.Property(e => e.Notes).HasMaxLength(500);
            entity.Property(e => e.TransactionType).HasMaxLength(20);
            entity.Property(e => e.VehicleId).HasColumnName("VehicleID");

            entity.HasOne(d => d.DailyRecord).WithOne(p => p.VehicleReserveTransaction)
                .HasForeignKey<VehicleReserveTransaction>(d => d.DailyRecordId)
                .HasConstraintName("FK_VehicleReserveTransactions_DailyRecords");

            entity.HasOne(d => d.Expense).WithMany(p => p.VehicleReserveTransactions)
                .HasForeignKey(d => d.ExpenseId)
                .HasConstraintName("FK_VehicleReserveTransactions_Expenses");

            entity.HasOne(d => d.Vehicle).WithMany(p => p.VehicleReserveTransactions)
                .HasForeignKey(d => d.VehicleId)
                .OnDelete(DeleteBehavior.ClientSetNull)
                .HasConstraintName("FK_VehicleReserveTransactions_Vehicles");
        });

        modelBuilder.Entity<VwDailyVehiclePerformance>(entity =>
        {
            entity
                .HasNoKey()
                .ToView("vw_DailyVehiclePerformance");

            entity.Property(e => e.AgreementId).HasColumnName("AgreementID");
            entity.Property(e => e.AmountPaid).HasColumnType("decimal(10, 2)");
            entity.Property(e => e.DailyRecordId).HasColumnName("DailyRecordID");
            entity.Property(e => e.DayStatus).HasMaxLength(20);
            entity.Property(e => e.DriverId).HasColumnName("DriverID");
            entity.Property(e => e.DriverRentShortfall).HasColumnType("decimal(11, 2)");
            entity.Property(e => e.RentDue).HasColumnType("decimal(10, 2)");
            entity.Property(e => e.RentResponsibility).HasMaxLength(20);
            entity.Property(e => e.VehicleId).HasColumnName("VehicleID");
        });

        modelBuilder.Entity<VwDriverManualBalance>(entity =>
        {
            entity
                .HasNoKey()
                .ToView("vw_DriverManualBalances");

            entity.Property(e => e.DriverId).HasColumnName("DriverID");
            entity.Property(e => e.FullName).HasMaxLength(100);
            entity.Property(e => e.ManualBalance).HasColumnType("decimal(38, 2)");
        });

        modelBuilder.Entity<VwFleetDashboard>(entity =>
        {
            entity
                .HasNoKey()
                .ToView("vw_FleetDashboard");

            entity.Property(e => e.AmountPaid).HasColumnType("decimal(38, 2)");
            entity.Property(e => e.CollectionRate).HasColumnType("decimal(9, 2)");
            entity.Property(e => e.CompanyExpensePaid).HasColumnType("decimal(38, 2)");
            entity.Property(e => e.CompanyMaintenancePaid).HasColumnType("decimal(38, 2)");
            entity.Property(e => e.DriverRentShortfall).HasColumnType("decimal(38, 2)");
            entity.Property(e => e.MaintenancePaid).HasColumnType("decimal(38, 2)");
            entity.Property(e => e.NetRentAfterCompanyExpenses).HasColumnType("decimal(38, 2)");
            entity.Property(e => e.RentDue).HasColumnType("decimal(38, 2)");
        });

        modelBuilder.Entity<VwMonthlyDriverKpi>(entity =>
        {
            entity
                .HasNoKey()
                .ToView("vw_MonthlyDriverKPIs");

            entity.Property(e => e.AmountPaid).HasColumnType("decimal(38, 2)");
            entity.Property(e => e.CollectionRate).HasColumnType("decimal(9, 2)");
            entity.Property(e => e.DriverId).HasColumnName("DriverID");
            entity.Property(e => e.DriverRentShortfall).HasColumnType("decimal(38, 2)");
            entity.Property(e => e.RecordedAttendanceRate).HasColumnType("decimal(9, 2)");
            entity.Property(e => e.RentDue).HasColumnType("decimal(38, 2)");
        });

        modelBuilder.Entity<VwMonthlyDriverPerformance>(entity =>
        {
            entity
                .HasNoKey()
                .ToView("vw_MonthlyDriverPerformance");

            entity.Property(e => e.AmountPaid).HasColumnType("decimal(38, 2)");
            entity.Property(e => e.DriverId).HasColumnName("DriverID");
            entity.Property(e => e.DriverRentShortfall).HasColumnType("decimal(38, 2)");
            entity.Property(e => e.RentDue).HasColumnType("decimal(38, 2)");
        });

        modelBuilder.Entity<VwMonthlyVehicleExpense>(entity =>
        {
            entity
                .HasNoKey()
                .ToView("vw_MonthlyVehicleExpenses");

            entity.Property(e => e.CompanyMaintenancePaid).HasColumnType("decimal(38, 2)");
            entity.Property(e => e.CompanyPaid).HasColumnType("decimal(38, 2)");
            entity.Property(e => e.MaintenancePaid).HasColumnType("decimal(38, 2)");
            entity.Property(e => e.TotalPaid).HasColumnType("decimal(38, 2)");
            entity.Property(e => e.VehicleId).HasColumnName("VehicleID");
        });

        modelBuilder.Entity<VwMonthlyVehicleFinancial>(entity =>
        {
            entity
                .HasNoKey()
                .ToView("vw_MonthlyVehicleFinancials");

            entity.Property(e => e.AmountPaid).HasColumnType("decimal(38, 2)");
            entity.Property(e => e.CollectionRate).HasColumnType("decimal(9, 2)");
            entity.Property(e => e.CompanyExpensePaid).HasColumnType("decimal(38, 2)");
            entity.Property(e => e.CompanyMaintenancePaid).HasColumnType("decimal(38, 2)");
            entity.Property(e => e.DriverRentShortfall).HasColumnType("decimal(38, 2)");
            entity.Property(e => e.MaintenancePaid).HasColumnType("decimal(38, 2)");
            entity.Property(e => e.NetRentAfterCompanyExpenses).HasColumnType("decimal(38, 2)");
            entity.Property(e => e.RentDue).HasColumnType("decimal(38, 2)");
            entity.Property(e => e.TotalExpensePaid).HasColumnType("decimal(38, 2)");
            entity.Property(e => e.VehicleId).HasColumnName("VehicleID");
        });

        modelBuilder.Entity<VwVehicleMaintenanceHistory>(entity =>
        {
            entity
                .HasNoKey()
                .ToView("vw_VehicleMaintenanceHistory");

            entity.Property(e => e.CompanyPaid).HasColumnType("decimal(38, 2)");
            entity.Property(e => e.Description).HasMaxLength(500);
            entity.Property(e => e.ExpenseId).HasColumnName("ExpenseID");
            entity.Property(e => e.TotalAmount).HasColumnType("decimal(10, 2)");
            entity.Property(e => e.TotalPaid).HasColumnType("decimal(38, 2)");
            entity.Property(e => e.UnpaidAmount).HasColumnType("decimal(38, 2)");
            entity.Property(e => e.VehicleId).HasColumnName("VehicleID");
        });

        modelBuilder.Entity<VwWeeklyDriverKpi>(entity =>
        {
            entity
                .HasNoKey()
                .ToView("vw_WeeklyDriverKPIs");

            entity.Property(e => e.AmountPaid).HasColumnType("decimal(38, 2)");
            entity.Property(e => e.CollectionRate).HasColumnType("decimal(9, 2)");
            entity.Property(e => e.DriverId).HasColumnName("DriverID");
            entity.Property(e => e.DriverRentShortfall).HasColumnType("decimal(38, 2)");
            entity.Property(e => e.RecordedAttendanceRate).HasColumnType("decimal(9, 2)");
            entity.Property(e => e.RentDue).HasColumnType("decimal(38, 2)");
        });

        modelBuilder.Entity<VwWeeklyDriverPerformance>(entity =>
        {
            entity
                .HasNoKey()
                .ToView("vw_WeeklyDriverPerformance");

            entity.Property(e => e.AmountPaid).HasColumnType("decimal(38, 2)");
            entity.Property(e => e.DriverId).HasColumnName("DriverID");
            entity.Property(e => e.DriverRentShortfall).HasColumnType("decimal(38, 2)");
            entity.Property(e => e.RentDue).HasColumnType("decimal(38, 2)");
        });

        OnModelCreatingPartial(modelBuilder);
    }

    partial void OnModelCreatingPartial(ModelBuilder modelBuilder);
}
