namespace Procurement.Domain.Enums;

public enum RequestEventType
{
    Created = 0,
    Updated = 1,
    Submitted = 2,
    Approved = 3,
    Rejected = 4,
    TakenInWork = 5,
    ItemOrdered = 6,
    ItemDelivered = 7,
    ItemCancelled = 8,
    Cancelled = 9,
    CommentAdded = 10,
}
