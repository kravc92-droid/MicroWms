using Procurement.Domain.Common;

namespace Procurement.Domain.Entities;

public class Attachment : Entity
{
    public Guid RequestId { get; private set; }
    public string FileName { get; private set; } = default!;
    public string ContentType { get; private set; } = default!;
    public long Size { get; private set; }
    public string StorageKey { get; private set; } = default!;
    public Guid UploadedById { get; private set; }
    public DateTime UploadedAtUtc { get; private set; }

    private Attachment() { }

    public static Attachment Create(
        Guid requestId,
        string fileName,
        string contentType,
        long size,
        string storageKey,
        Guid uploadedById,
        DateTime uploadedAtUtc)
    {
        if (size <= 0)
            throw new DomainException("Размер файла должен быть больше нуля.", "attachment_invalid_size");

        return new Attachment
        {
            RequestId = requestId,
            FileName = fileName,
            ContentType = contentType,
            Size = size,
            StorageKey = storageKey,
            UploadedById = uploadedById,
            UploadedAtUtc = uploadedAtUtc,
        };
    }
}
