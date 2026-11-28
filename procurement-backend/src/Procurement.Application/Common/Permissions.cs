namespace Procurement.Application.Common;

public static class Permissions
{
    public const string RequestsViewAll = "requests.viewAll";
    public const string RequestsCreate = "requests.create";
    public const string RequestsEditOwn = "requests.editOwn";
    public const string RequestsEditAll = "requests.editAll";
    public const string RequestsCancelOwn = "requests.cancelOwn";
    public const string RequestsCancelAll = "requests.cancelAll";

    public const string PurchasingTake = "purchasing.take";
    public const string PurchasingMarkOrdered = "purchasing.markOrdered";
    public const string PurchasingMarkDelivered = "purchasing.markDelivered";
    public const string PurchasingCancelItem = "purchasing.cancelItem";

    public const string ApprovalsDecide = "approvals.decide";

    public const string CommentsAdd = "comments.add";

    public const string AdminUsers = "admin.users";
    public const string AdminDepartments = "admin.departments";
    public const string AdminRoles = "admin.roles";
    public const string AdminAudit = "admin.audit";

    public static class BuiltInRoles
    {
        public const string Initiator = "initiator";
        public const string Buyer = "buyer";
        public const string Manager = "manager";
        public const string Admin = "admin";

        public static readonly IReadOnlyDictionary<string, string[]> DefaultPermissions = new Dictionary<string, string[]>
        {
            [Initiator] =
            [
                RequestsCreate,
                RequestsEditOwn,
                RequestsCancelOwn,
                CommentsAdd,
            ],
            [Buyer] =
            [
                RequestsViewAll,
                RequestsCreate,
                RequestsEditOwn,
                RequestsCancelOwn,
                RequestsCancelAll,
                PurchasingTake,
                PurchasingMarkOrdered,
                PurchasingMarkDelivered,
                PurchasingCancelItem,
                CommentsAdd,
            ],
            [Manager] =
            [
                RequestsViewAll,
                ApprovalsDecide,
                CommentsAdd,
            ],
            [Admin] =
            [
                RequestsViewAll,
                RequestsCreate,
                RequestsEditAll,
                RequestsCancelAll,
                PurchasingTake,
                PurchasingMarkOrdered,
                PurchasingMarkDelivered,
                PurchasingCancelItem,
                ApprovalsDecide,
                CommentsAdd,
                AdminUsers,
                AdminDepartments,
                AdminRoles,
                AdminAudit,
            ],
        };
    }
}
