using Carrr.Application.DTOs;

namespace Carrr.Application.Interfaces;

public interface IDriverRepository
{
    Task<IReadOnlyList<DriverDto>> GetAllAsync(
        CancellationToken ct = default);

    Task<DriverDto?> GetByIdAsync(
        int id, CancellationToken ct = default);

    Task<DriverDto> CreateAsync(
        DriverRequest request, CancellationToken ct = default);

    Task<DriverDto?> UpdateAsync(
        int id, DriverRequest request, CancellationToken ct = default);

    Task<bool> SetArchivedAsync(
        int id,
        bool isArchived,
        CancellationToken ct = default);

}

public sealed class DuplicateDriverException : Exception
{
    public DuplicateDriverException()
        : base("National ID or license number already exists.")
    {
    }
}
