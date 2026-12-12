using Carrr.Application.DTOs;

namespace Carrr.Application.Interfaces;

public interface IAgreementRepository
{
    Task<IReadOnlyList<AgreementDto>> GetAsync(
        int? assignmentId = null,
        bool activeOnly = false,
        CancellationToken ct = default);

    Task<AgreementDto?> GetByIdAsync(
        int id, CancellationToken ct = default);

    Task<AgreementDto> CreateAsync(
        AgreementRequest request,
        CancellationToken ct = default);

    Task<AgreementDto> EndAsync(
        int id, EndAgreementRequest request,
        CancellationToken ct = default);

    Task<AgreementDto> RenewAsync(
        int id, AgreementTermsRequest request,
        CancellationToken ct = default);
}

public sealed class AgreementException : Exception
{
    public int StatusCode { get; }

    public AgreementException(int statusCode, string message)
        : base(message)
    {
        StatusCode = statusCode;
    }
}
