using Microsoft.AspNetCore.Identity.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore;
using Procurement.Application.Abstractions;
using Procurement.Domain.Entities;
using Procurement.Infrastructure.Identity;

namespace Procurement.Infrastructure.Persistence;

public class ProcurementDbContext(
    DbContextOptions<ProcurementDbContext> options,
    AuditSaveChangesInterceptor auditInterceptor)
    : IdentityDbContext<ApplicationUser, ApplicationRole, Guid>(options), IApplicationDbContext
{
    public DbSet<PurchaseRequest> PurchaseRequests => Set<PurchaseRequest>();
    public DbSet<Department> Departments => Set<Department>();
    public DbSet<RequestEvent> RequestEvents => Set<RequestEvent>();
    public DbSet<AuditLog> AuditLogs => Set<AuditLog>();
    public DbSet<RolePermission> RolePermissions => Set<RolePermission>();

    protected override void OnConfiguring(DbContextOptionsBuilder optionsBuilder)
        => optionsBuilder.AddInterceptors(auditInterceptor);

    protected override void OnModelCreating(ModelBuilder modelBuilder)
    {
        base.OnModelCreating(modelBuilder);
        modelBuilder.ApplyConfigurationsFromAssembly(typeof(ProcurementDbContext).Assembly);

        if (Database.ProviderName != "Microsoft.EntityFrameworkCore.Sqlite")
        {
            modelBuilder.Entity<PurchaseRequest>().Property<uint>("xmin").IsRowVersion();
            modelBuilder.Entity<PurchaseRequestItem>().Property<uint>("xmin").IsRowVersion();
        }
    }
}
