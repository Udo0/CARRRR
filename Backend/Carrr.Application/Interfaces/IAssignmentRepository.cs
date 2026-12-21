using Carrr.Application.DTOs;

namespace Carrr.Application.Interfaces;

public interface IAssignmentRepository
{
    Task<IReadOnlyList<AssignmentDto>> GetAsync(
        int? vehicleId = null,
        int? driverId = null,
        bool activeOnly = false,
        CancellationToken ct = default);

    Task<AssignmentDto> CreateAsync(
        AssignmentRequest request,
        CancellationToken ct = default);

    Task<AssignmentDto> EndAsync(
        int id,
        EndAssignmentRequest request,
        CancellationToken ct = default);
}

public sealed class AssignmentException : Exception
{
    public int StatusCode { get; }

    public AssignmentException(int statusCode, string message)
        : base(message)
    {
        StatusCode = statusCode;
    }
}
