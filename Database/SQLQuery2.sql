USE CarrrDB;
GO

SET XACT_ABORT ON;

BEGIN TRY
    BEGIN TRANSACTION;

    -- التأكد من وجود الاتفاق الأول بالشكل المتوقع
    IF NOT EXISTS (
        SELECT 1
        FROM dbo.RentalAgreements
        WHERE AgreementID = 1
          AND AssignmentID = 1
          AND StartDate = '2026-09-29'
    )
    BEGIN
        THROW 50001, 'Agreement 1 does not match the expected data. No changes made.', 1;
    END;

    -- منع وجود أكثر من اتفاق بنفس تاريخ البداية
    IF (
        SELECT COUNT(*)
        FROM dbo.RentalAgreements
        WHERE AssignmentID = 1
          AND StartDate = '2026-10-07'
    ) > 1
    BEGIN
        THROW 50002, 'Duplicate agreements found for 2026-10-07.', 1;
    END;

    -- تحديث شرط يوم الإجازة للسماح بـ Not Fixed
    ALTER TABLE dbo.RentalAgreements
    DROP CONSTRAINT CK_RentalAgreements_OffDay;

    ALTER TABLE dbo.RentalAgreements
    ADD CONSTRAINT CK_RentalAgreements_OffDay
    CHECK (
        WeeklyOffDay IN (
            N'Monday',
            N'Tuesday',
            N'Wednesday',
            N'Thursday',
            N'Friday',
            N'Saturday',
            N'Sunday',
            N'Not Fixed'
        )
    );

    -- تصحيح الاتفاق الأول
    UPDATE dbo.RentalAgreements
    SET
        DailyRent = 700.00,
        EndDate = '2026-10-06',
        WeeklyOffDay = N'Not Fixed'
    WHERE AgreementID = 1;

    -- التأكد من عدم وجود اتفاق ثانٍ بقيم مختلفة
    IF EXISTS (
        SELECT 1
        FROM dbo.RentalAgreements
        WHERE AssignmentID = 1
          AND StartDate = '2026-10-07'
          AND (
              DailyRent <> 600.00
              OR EndDate IS NOT NULL
          )
    )
    BEGIN
        THROW 50003, 'An agreement exists on 2026-10-07 but its data is different.', 1;
    END;

    -- إضافة الاتفاق الثاني إذا لم يكن موجوداً
    IF NOT EXISTS (
        SELECT 1
        FROM dbo.RentalAgreements
        WHERE AssignmentID = 1
          AND StartDate = '2026-10-07'
    )
    BEGIN
        INSERT INTO dbo.RentalAgreements
        (
            AssignmentID,
            DailyRent,
            WeeklyOffDay,
            StartDate,
            EndDate,
            Notes
        )
        VALUES
        (
            1,
            600.00,
            N'Not Fixed',
            '2026-10-07',
            NULL,
            N'New agreement effective 2026-10-07. Daily records determine actual charges.'
        );
    END;

    -- عرض النتيجة
    SELECT *
    FROM dbo.RentalAgreements
    WHERE AssignmentID = 1
    ORDER BY StartDate;

    COMMIT TRANSACTION;
END TRY
BEGIN CATCH
    IF @@TRANCOUNT > 0
        ROLLBACK TRANSACTION;

    THROW;
END CATCH;