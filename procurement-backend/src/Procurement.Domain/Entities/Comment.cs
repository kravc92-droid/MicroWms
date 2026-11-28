using Procurement.Domain.Common;

namespace Procurement.Domain.Entities;

public class Comment : Entity
{
    public Guid RequestId { get; private set; }
    public Guid? ItemId { get; private set; }
    public Guid AuthorId { get; private set; }
    public string Text { get; private set; } = default!;
    public DateTime CreatedAtUtc { get; private set; }
    public DateTime? EditedAtUtc { get; private set; }

    private Comment() { }

    internal static Comment Create(Guid requestId, Guid? itemId, Guid authorId, string text, DateTime createdAtUtc)
    {
        if (string.IsNullOrWhiteSpace(text))
            throw new DomainException("Текст пометки не может быть пустым.", "comment_empty");

        return new Comment
        {
            RequestId = requestId,
            ItemId = itemId,
            AuthorId = authorId,
            Text = text,
            CreatedAtUtc = createdAtUtc,
        };
    }

    public void EditText(Guid userId, string text, DateTime atUtc)
    {
        if (AuthorId != userId)
            throw new DomainException("Редактировать можно только свои пометки.", "comment_not_author");

        if (string.IsNullOrWhiteSpace(text))
            throw new DomainException("Текст пометки не может быть пустым.", "comment_empty");

        Text = text;
        EditedAtUtc = atUtc;
    }
}
