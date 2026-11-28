using Procurement.Domain.Common;

namespace Procurement.Domain.Events;

public record RequestCreatedEvent(Guid UserId, DateTime OccurredAtUtc, Guid RequestId, string Number) : IDomainEvent;
public record RequestUpdatedEvent(Guid UserId, DateTime OccurredAtUtc, Guid RequestId) : IDomainEvent;
public record RequestSubmittedEvent(Guid UserId, DateTime OccurredAtUtc, Guid RequestId, string Number) : IDomainEvent;
public record RequestApprovedEvent(Guid UserId, DateTime OccurredAtUtc, Guid RequestId, string Number, bool Auto) : IDomainEvent;
public record RequestRejectedEvent(Guid UserId, DateTime OccurredAtUtc, Guid RequestId, string Number, string Reason) : IDomainEvent;
public record RequestTakenInWorkEvent(Guid UserId, DateTime OccurredAtUtc, Guid RequestId, string Number) : IDomainEvent;
public record RequestCancelledEvent(Guid UserId, DateTime OccurredAtUtc, Guid RequestId, string Number, string Reason) : IDomainEvent;
