namespace Procurement.Application.Abstractions;

public interface IRequestNumberGenerator
{
    Task<string> GenerateNextAsync(DateTime nowUtc, CancellationToken cancellationToken = default);
}
