using System;
using System.Collections.Generic;

namespace Carrr.Infrastructure.Persistence.Models;

public partial class VehicleReserveRate
{
    public int ReserveRateId { get; set; }

    public int VehicleId { get; set; }

    public decimal DailyReserveAmount { get; set; }

    public DateOnly StartDate { get; set; }

    public DateOnly? EndDate { get; set; }

    public DateTime CreatedAt { get; set; }

    public virtual Vehicle Vehicle { get; set; } = null!;
}
