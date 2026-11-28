namespace Procurement.Domain.Common;

public interface IDomainEvent
{
    Guid UserId { get; }
    DateTime OccurredAtUtc { get; }
}

public abstract class Entity
{
    public Guid Id { get; protected set; } = Guid.NewGuid();

    public bool IsDeleted { get; protected set; }

    private readonly List<IDomainEvent> _domainEvents = [];

    public IReadOnlyCollection<IDomainEvent> DomainEvents => _domainEvents;

    protected void Raise(IDomainEvent domainEvent) => _domainEvents.Add(domainEvent);

    public void ClearDomainEvents() => _domainEvents.Clear();
}
