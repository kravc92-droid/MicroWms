using Perms = Procurement.Application.Common.Permissions;
using Microsoft.EntityFrameworkCore;
using Procurement.Application.Abstractions;
using Procurement.Application.Common;
using Procurement.Application.Dto;
using Procurement.Domain.Entities;

namespace Procurement.Application.Requests;

public record AddCommentCommand(Guid RequestId, Guid? ItemId, string Text)
{
    public class Handler(RequestHandlerDeps deps) : RequestHandlerBase(deps.Db, deps.CurrentUser, deps.Permissions, deps.Time)
    {
        public async Task<CommentDto> Handle(AddCommentCommand command, CancellationToken cancellationToken)
        {
            await EnsurePermissionAsync(Perms.CommentsAdd, cancellationToken);

            var request = await LoadRequestAsync(command.RequestId, cancellationToken);
            var comment = request.AddComment(UserId, command.Text.Trim(), command.ItemId, NowUtc);

            PersistHistory(request);
            await Db.SaveChangesAsync(cancellationToken);

            return new CommentDto(comment.Id, comment.ItemId, comment.AuthorId, comment.Text, comment.CreatedAtUtc, comment.EditedAtUtc);
        }
    }
}

public record EditCommentCommand(Guid RequestId, Guid CommentId, string Text)
{
    public class Handler(RequestHandlerDeps deps) : RequestHandlerBase(deps.Db, deps.CurrentUser, deps.Permissions, deps.Time)
    {
        public async Task Handle(EditCommentCommand command, CancellationToken cancellationToken)
        {
            var request = await LoadRequestAsync(command.RequestId, cancellationToken);
            request.EditComment(command.CommentId, UserId, command.Text.Trim(), NowUtc);
            await Db.SaveChangesAsync(cancellationToken);
        }
    }
}
