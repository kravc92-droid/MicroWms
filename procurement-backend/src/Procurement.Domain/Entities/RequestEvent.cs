using Procurement.Domain.Enums;

namespace Procurement.Domain.Entities;

public class RequestEvent
{
    public Guid Id { get; private set; } = Guid.NewGuid();
    public Guid RequestId { get; private set; }
    public Guid? ItemId { get; private set; }
    public Guid UserId { get; private set; }
    public RequestEventType EventType { get; private set; }
    public string Payload { get; private set; } = "{}";
    public DateTime CreatedAtUtc { get; private set; }

    private RequestEvent() { }

    public RequestEvent(
        Guid requestId,
        Guid? itemId,
        Guid userId,
        RequestEventType eventType,
        string payload,
        DateTime createdAtUtc)
    {
        RequestId = requestId;
        ItemId = itemId;
        UserId = userId;
        EventType = eventType;
        Payload = payload;
        CreatedAtUtc = createdAtUtc;
    }
}
