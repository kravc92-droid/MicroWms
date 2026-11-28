namespace Procurement.Domain.Entities;

public class AuditLog
{
    public Guid Id { get; private set; } = Guid.NewGuid();
    public Guid? UserId { get; private set; }
    public string EntityType { get; private set; } = default!;
    public string EntityId { get; private set; } = default!;
    public string Action { get; private set; } = default!;
    public string Changes { get; private set; } = "{}";
    public DateTime CreatedAtUtc { get; private set; }
    public string? IpAddress { get; private set; }
    public Guid CorrelationId { get; private set; }

    private AuditLog() { }

    public AuditLog(
        Guid? userId,
        string entityType,
        string entityId,
        string action,
        string changes,
        DateTime createdAtUtc,
        string? ipAddress,
        Guid correlationId)
    {
        UserId = userId;
        EntityType = entityType;
        EntityId = entityId;
        Action = action;
        Changes = changes;
        CreatedAtUtc = createdAtUtc;
        IpAddress = ipAddress;
        CorrelationId = correlationId;
    }
}
