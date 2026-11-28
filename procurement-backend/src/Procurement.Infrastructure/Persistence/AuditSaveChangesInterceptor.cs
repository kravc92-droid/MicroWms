using System.Text.Json;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.ChangeTracking;
using Microsoft.EntityFrameworkCore.Diagnostics;
using Procurement.Application.Abstractions;
using Procurement.Domain.Entities;

namespace Procurement.Infrastructure.Persistence;

public class AuditSaveChangesInterceptor(ICurrentUser currentUser) : SaveChangesInterceptor
{
    private static readonly JsonSerializerOptions JsonOptions = new(JsonSerializerDefaults.Web);

    private static readonly HashSet<string> AuditedTypes =
    [
        nameof(PurchaseRequest),
        nameof(PurchaseRequestItem),
        nameof(Comment),
        nameof(Attachment),
        nameof(Department),
    ];

    public override ValueTask<InterceptionResult<int>> SavingChangesAsync(
        DbContextEventData eventData,
        InterceptionResult<int> result,
        CancellationToken cancellationToken = default)
    {
        if (eventData.Context is not null)
            CollectAuditEntries(eventData.Context);

        return base.SavingChangesAsync(eventData, result, cancellationToken);
    }

    private void CollectAuditEntries(DbContext context)
    {
        var nowUtc = DateTime.UtcNow;
        var userId = currentUser.UserId;
        var ipAddress = currentUser.IpAddress;
        var correlationId = currentUser.CorrelationId;

        foreach (var entry in context.ChangeTracker.Entries().ToList())
        {
            if (entry.Entity is AuditLog || entry.Entity is RequestEvent)
                continue;

            if (!AuditedTypes.Contains(entry.Entity.GetType().Name))
                continue;

            var action = entry.State switch
            {
                EntityState.Added => "create",
                EntityState.Deleted => "delete",
                EntityState.Modified => entry.Properties.Any(p => p.Metadata.Name == "IsDeleted" && p.IsModified && (bool?)p.CurrentValue == true) ? "delete" : "update",
                _ => null,
            };

            if (action is null)
                continue;

            var changes = entry.State == EntityState.Added
                ? CollectCurrentValues(entry)
                : CollectChangedValues(entry);

            if (changes.Count == 0 && action == "update")
                continue;

            context.Add(new AuditLog(
                userId,
                entry.Entity.GetType().Name,
                entry.Property("Id").CurrentValue?.ToString() ?? "unknown",
                action,
                JsonSerializer.Serialize(changes, JsonOptions),
                nowUtc,
                ipAddress,
                correlationId));
        }
    }

    private static Dictionary<string, object?> CollectChangedValues(EntityEntry entry)
    {
        var changes = new Dictionary<string, object?>();
        foreach (var property in entry.Properties)
        {
            if (!property.IsModified || property.Metadata.Name == "xmin")
                continue;

            changes[property.Metadata.Name] = new
            {
                from = property.OriginalValue,
                to = property.CurrentValue,
            };
        }

        return changes;
    }

    private static Dictionary<string, object?> CollectCurrentValues(EntityEntry entry)
    {
        var changes = new Dictionary<string, object?>();
        foreach (var property in entry.Properties)
        {
            if (property.Metadata.Name == "xmin")
                continue;

            changes[property.Metadata.Name] = property.CurrentValue;
        }

        return changes;
    }
}
