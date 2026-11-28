using Microsoft.EntityFrameworkCore;
using Procurement.Domain.Entities;

namespace Procurement.Application.Abstractions;

public interface IApplicationDbContext
{
    DbSet<PurchaseRequest> PurchaseRequests { get; }
    DbSet<Department> Departments { get; }
    DbSet<RequestEvent> RequestEvents { get; }
    DbSet<AuditLog> AuditLogs { get; }

    Task<int> SaveChangesAsync(CancellationToken cancellationToken = default);
}
