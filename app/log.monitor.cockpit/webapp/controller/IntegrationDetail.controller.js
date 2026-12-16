sap.ui.define([
    "com/hrpath/log/monitor/cockpit/controller/BaseController",
    "sap/ui/model/Filter",
    "sap/ui/model/FilterOperator",
    "sap/ui/model/FilterType",
    "sap/ui/model/Sorter",
    "sap/ui/model/json/JSONModel",
    "sap/m/MessageBox",
    "sap/m/MessageToast"
], (BaseController, Filter, FilterOperator, FilterType, Sorter, JSONModel, MessageBox, MessageToast) => {
    "use strict";

    const SAMPLE_EXECUTED_AT = "2026-01-15T10:30:00.000Z";
    const NOTIFICATION_TABLE_IDS = ["notificationUsersTable", "notificationGroupsTable"];
    const LINK_GROUP = "link";
    // The deferred group of BaseController, shared with the entity dialogs
    const DIALOG_GROUP = "dialog";

    // Users and groups with access become notification recipients the same way; only these settings differ
    const NOTIFICATION_KINDS = {
        users: {
            fragment: "LinkNotificationUsersDialog",
            foreignKey: "user_ID",
            searchPaths: ["name", "email"],
            tableId: "notificationUsersTable",
            linkedToastKey: "notificationUsersLinked",
            unlinkTextKey: "unlinkNotificationUsersText",
            unlinkedToastKey: "notificationUsersUnlinked"
        },
        groups: {
            fragment: "LinkNotificationGroupsDialog",
            foreignKey: "integrationGroup_ID",
            // Only groups that already have access to this integration can be notified about it
            baseFilterPath: "integration_ID",
            searchPaths: ["group/description", "group/iasUserGroup"],
            tableId: "notificationGroupsTable",
            linkedToastKey: "notificationGroupsLinked",
            unlinkTextKey: "unlinkNotificationGroupsText",
            unlinkedToastKey: "notificationGroupsUnlinked"
        }
    };

    return BaseController.extend("com.hrpath.log.monitor.cockpit.controller.IntegrationDetail", {
        onInit() {
            BaseController.prototype.onInit.apply(this, arguments);
            this.getView().setModel(new JSONModel({}), "apiSample");
            this.getRouter().getRoute("integrationDetail").attachPatternMatched(this._onRouteMatched, this);
        },

        /** The status checkboxes save on click ($auto), so a rejected PATCH is reported and rolled back here. */
        _attachNotificationPatchHandlers() {
            if (this._bPatchHandlersAttached) return;
            this._bPatchHandlersAttached = true;
            NOTIFICATION_TABLE_IDS.forEach(sTableId => {
                this.byId(sTableId).getBinding("items").attachPatchCompleted(oEvent => {
                    if (oEvent.getParameter("success")) return;
                    const oBinding = oEvent.getSource();
                    MessageBox.error(this._lastErrorMessage());
                    // The rejected change counts as pending only once the model finished handling the response
                    setTimeout(() => oBinding.resetChanges(), 0);
                });
            });
        },

        _onRouteMatched(oEvent) {
            const sId = this._sIntegrationId = oEvent.getParameter("arguments").id;
            this.bindViewElement(`/Integrations(${sId})`);
            this._attachNotificationPatchHandlers();
        },

        onNavBack() {
            this.getRouter().navTo("integrations");
        },

        onEdit() {
            this.openEntityDialog({
                fragment: "IntegrationDialog",
                title: this.getText("editIntegration"),
                context: this.getView().getBindingContext()
            });
        },

        onSearchFields(oEvent) {
            this.searchTable("fieldsTable", ["fieldName", "label", "description"], oEvent.getParameter("newValue"));
        },

        onAddField() {
            this.openEntityDialog({
                fragment: "IntegrationFieldDialog",
                title: this.getText("newField"),
                listPath: "fields",
                parentContext: this.getView().getBindingContext(),
                initialData: { isFilterable: false },
                refreshTableId: "fieldsTable"
            });
        },

        onEditField(oEvent) {
            this.openEntityDialog({
                fragment: "IntegrationFieldDialog",
                title: this.getText("editField"),
                context: oEvent.getSource().getBindingContext()
            });
        },

        onDeleteFields() {
            const iCount = this.byId("fieldsTable").getSelectedContexts().length;
            this.confirmDelete({
                tableId: "fieldsTable",
                title: this.getText("deleteFieldsTitle"),
                text: this.getCountText("deleteFieldsText", iCount),
                toastKey: "fieldsDeleted"
            });
        },

        // The recipient tables are filtered by kind at binding time, so the search must not replace that filter
        onSearchNotificationUsers(oEvent) {
            this.searchTable("notificationUsersTable", ["user/name", "user/email"], oEvent.getParameter("newValue"), FilterType.Control);
        },

        /** Collects the user count of each notified group from the loaded rows, for the Usuários column. */
        onNotificationGroupsUpdateFinished(oEvent) {
            this.onTableUpdateFinished(oEvent);
            const aContexts = oEvent.getSource().getBinding("items").getAllCurrentContexts();
            this.getViewModel().setProperty("/userCounts", Object.fromEntries(aContexts.map(oContext => [
                oContext.getProperty("ID"),
                (oContext.getObject("integrationGroup/group/userGroups") ?? []).length
            ])));
        },

        onSearchNotificationGroups(oEvent) {
            this.searchTable("notificationGroupsTable", ["integrationGroup/group/description", "integrationGroup/group/iasUserGroup"],
                oEvent.getParameter("newValue"), FilterType.Control);
        },

        /* ---------- groups with access ---------- */

        onSearchAccessGroups(oEvent) {
            this.searchTable("accessGroupsTable", ["group/description", "group/iasUserGroup"], oEvent.getParameter("newValue"));
        },

        /** Collects the user count of each linked group from the loaded rows, for the Usuários column. */
        onAccessGroupsUpdateFinished(oEvent) {
            this.onTableUpdateFinished(oEvent);
            const aContexts = oEvent.getSource().getBinding("items").getAllCurrentContexts();
            this.getViewModel().setProperty("/accessGroupUserCounts", Object.fromEntries(aContexts.map(oContext => [
                oContext.getProperty("ID"),
                (oContext.getObject("group/userGroups") ?? []).length
            ])));
        },

        async onLinkAccessGroups() {
            this._oLinkAccessGroupsDialog ??= await this.loadFragment({
                name: "com.hrpath.log.monitor.cockpit.fragment.LinkAccessGroupsDialog"
            });

            // Fresh request on every open, so groups linked in the meantime are not offered
            const oBinding = this._oLinkAccessGroupsDialog.getBinding("items");
            oBinding.filter(this._getWithoutAccessFilter());
            if (oBinding.isSuspended()) oBinding.resume(); else oBinding.refresh();
            this._oLinkAccessGroupsDialog.open();
        },

        _getWithoutAccessFilter() {
            return new Filter({
                path: "integrationGroups",
                operator: FilterOperator.All,
                variable: "link",
                condition: new Filter("link/integration_ID", FilterOperator.NE, this._sIntegrationId)
            });
        },

        onAccessGroupLinkDialogSearch(oEvent) {
            const sQuery = (oEvent.getParameter("value") ?? "").trim();
            const aFilters = [this._getWithoutAccessFilter()];
            if (sQuery) {
                aFilters.push(new Filter({
                    filters: ["description", "iasUserGroup"].map(sPath => new Filter({
                        path: sPath,
                        operator: FilterOperator.Contains,
                        value1: sQuery,
                        caseSensitive: false
                    })),
                    and: false
                }));
            }
            oEvent.getSource().getBinding("items").filter(new Filter({ filters: aFilters, and: true }));
        },

        async onAccessGroupLinkDialogConfirm(oEvent) {
            const aContexts = oEvent.getParameter("selectedContexts") ?? [];
            if (aContexts.length === 0) return;

            const oModel = this.getView().getModel();
            const oLinkBinding = oModel.bindList("/IntegrationGroups", undefined, [], [], { $$updateGroupId: LINK_GROUP });
            aContexts.forEach(oContext => {
                oLinkBinding.create({ integration_ID: this._sIntegrationId, group_ID: oContext.getProperty("ID") })
                    .created().catch(() => { /* discarded by resetChanges below */ });
            });

            await oModel.submitBatch(LINK_GROUP);
            if (oModel.hasPendingChanges(LINK_GROUP)) {
                MessageBox.error(this._lastErrorMessage());
                oModel.resetChanges(LINK_GROUP);
            } else {
                MessageToast.show(this.getCountText("accessGroupsLinked", aContexts.length));
            }
            this.refreshTable("accessGroupsTable");
        },

        onUnlinkAccessGroups() {
            const iCount = this.byId("accessGroupsTable").getSelectedContexts().length;
            const sIntegration = this.getView().getBindingContext().getProperty("description");
            this.confirmDelete({
                tableId: "accessGroupsTable",
                title: this.getText("unlink"),
                text: `${this.getCountText("unlinkAccessGroupsText", iCount, [sIntegration])}\n\n${this.getText("unlinkAccessGroupsTextInfo")}`,
                toastKey: "accessGroupsUnlinked",
                confirmText: this.getText("unlink"),
                // The service also deletes the notifications of the removed links, which only a refresh shows
                onDeleted: () => this.refreshTable("accessGroupsTable")
            });
        },

        /* ---------- notification recipients ---------- */

        onLinkNotificationUsers() {
            this._openNotificationLinkDialog("users");
        },

        onLinkNotificationGroups() {
            this._openNotificationLinkDialog("groups");
        },

        async _openNotificationLinkDialog(sKind) {
            this._oNotificationKind = NOTIFICATION_KINDS[sKind];
            this._mNotificationDialogs ??= {};
            this._mNotificationDialogs[sKind] ??= await this.loadFragment({
                name: `com.hrpath.log.monitor.cockpit.fragment.${this._oNotificationKind.fragment}`
            });
            const oDialog = this._mNotificationDialogs[sKind];

            // Fresh request on every open, so recipients linked in the meantime are not offered
            const oBinding = oDialog.getBinding("items");
            oBinding.filter(this._getNotNotifiedFilter());
            if (oBinding.isSuspended()) oBinding.resume(); else oBinding.refresh();
            oDialog.open();
        },

        _getNotNotifiedFilter() {
            const { baseFilterPath } = this._oNotificationKind;
            const aFilters = [new Filter({
                path: "notifications",
                operator: FilterOperator.All,
                variable: "notification",
                condition: new Filter("notification/integration_ID", FilterOperator.NE, this._sIntegrationId)
            })];
            if (baseFilterPath) aFilters.push(new Filter(baseFilterPath, FilterOperator.EQ, this._sIntegrationId));
            return new Filter({ filters: aFilters, and: true });
        },

        onNotificationLinkDialogSearch(oEvent) {
            const sQuery = (oEvent.getParameter("value") ?? "").trim();
            const aFilters = [this._getNotNotifiedFilter()];
            if (sQuery) {
                aFilters.push(new Filter({
                    filters: this._oNotificationKind.searchPaths.map(sPath => new Filter({
                        path: sPath,
                        operator: FilterOperator.Contains,
                        value1: sQuery,
                        caseSensitive: false
                    })),
                    and: false
                }));
            }
            oEvent.getSource().getBinding("items").filter(new Filter({ filters: aFilters, and: true }));
        },

        async onNotificationLinkDialogConfirm(oEvent) {
            const aContexts = oEvent.getParameter("selectedContexts") ?? [];
            if (aContexts.length === 0) return;

            const { foreignKey, tableId, linkedToastKey } = this._oNotificationKind;
            const oModel = this.getView().getModel();
            const oLinkBinding = oModel.bindList("/IntegrationNotifications", undefined, [], [], { $$updateGroupId: LINK_GROUP });
            aContexts.forEach(oContext => {
                // Erro is the useful default for a log monitor; the other statuses are checked in the table
                oLinkBinding.create({
                    integration_ID: this._sIntegrationId,
                    [foreignKey]: oContext.getProperty("ID"),
                    notifyOnError: true
                }).created().catch(() => { /* discarded by resetChanges below */ });
            });

            await oModel.submitBatch(LINK_GROUP);
            if (oModel.hasPendingChanges(LINK_GROUP)) {
                MessageBox.error(this._lastErrorMessage());
                oModel.resetChanges(LINK_GROUP);
            } else {
                MessageToast.show(this.getCountText(linkedToastKey, aContexts.length));
            }
            this.refreshTable(tableId);
        },

        onUnlinkNotificationUsers() {
            this._confirmUnlinkNotification("users");
        },

        onUnlinkNotificationGroups() {
            this._confirmUnlinkNotification("groups");
        },

        _confirmUnlinkNotification(sKind) {
            const { tableId, unlinkTextKey, unlinkedToastKey } = NOTIFICATION_KINDS[sKind];
            const iCount = this.byId(tableId).getSelectedContexts().length;
            const sIntegration = this.getView().getBindingContext().getProperty("description");
            this.confirmDelete({
                tableId,
                title: this.getText("unlink"),
                text: `${this.getCountText(unlinkTextKey, iCount, [sIntegration])}\n\n${this.getText(`${unlinkTextKey}Info`)}`,
                toastKey: unlinkedToastKey,
                confirmText: this.getText("unlink")
            });
        },

        /* ---------- reprocessing configuration ---------- */

        /**
         * The section edits the page's own entity in the deferred "dialog" group, so the switch,
         * the destination, the trigger path and the chosen field are saved in one request and the
         * server's rejection of an incomplete configuration reaches the administrator.
         */
        async onSaveReprocessing() {
            const oModel = this.getView().getModel();
            const oCard = this.byId("reprocessingCard");
            oCard.setBusy(true);
            try {
                await oModel.submitBatch(DIALOG_GROUP);
                if (oModel.hasPendingChanges(DIALOG_GROUP)) {
                    MessageBox.error(this._lastErrorMessage());
                    oModel.resetChanges(DIALOG_GROUP);
                    return;
                }
                MessageToast.show(this.getText("saved"));
            } finally {
                oCard.setBusy(false);
            }
        },

        onCancelReprocessing() {
            this.getView().getModel().resetChanges(DIALOG_GROUP);
        },

        onAccessGroupPress(oEvent) {
            this.getRouter().navTo("groupDetail", { id: oEvent.getSource().getBindingContext().getProperty("group/ID") });
        },

        /* ---------- integration API ---------- */

        async onShowApi() {
            const oContext = this.getView().getBindingContext();
            // Read the fields through their own binding: the fields table carries the page's search filter
            const aFields = await this.getView().getModel()
                .bindList("fields", oContext, [new Sorter("fieldName")], [], { $select: "fieldName" })
                .requestContexts(0, 1000);
            // The payload is always a collection of records: one object per record
            const aPayload = [Object.fromEntries(aFields.map(oField => [oField.getProperty("fieldName"), ""]))];
            const oPaths = await this._requestApiPaths();
            const sLogsPath = oPaths.logs ?? "";

            const oCreate = {
                integration_ID: oContext.getProperty("ID"),
                executedAt: SAMPLE_EXECUTED_AT,
                status: "RUNNING",
                payload: aPayload
            };
            const oAppend = {
                integrationLog_ID: this.getText("apiSampleLogId"),
                payload: aPayload
            };
            const oFinalise = { status: "ERROR" };

            this.getView().getModel("apiSample").setData({
                hasFields: aFields.length > 0,
                // One entry per call of the lifecycle; "display" is read on screen, "body" is copied.
                // The payload goes expanded on screen and as the JSON string the API expects in "body".
                calls: [
                    {
                        key: "create",
                        tab: this.getText("apiTabCallCreate"),
                        description: this.getText("apiCallCreate"),
                        method: "POST",
                        state: "Information",
                        endpoint: sLogsPath,
                        payloadHint: true,
                        display: JSON.stringify(oCreate, null, 2),
                        body: JSON.stringify({ ...oCreate, payload: JSON.stringify(aPayload) }, null, 2)
                    },
                    {
                        key: "append",
                        tab: this.getText("apiTabCallAppend"),
                        description: this.getText("apiCallAppend"),
                        method: "POST",
                        state: "Information",
                        endpoint: oPaths.payloads ?? "",
                        payloadHint: true,
                        display: JSON.stringify(oAppend, null, 2),
                        body: JSON.stringify({ ...oAppend, payload: JSON.stringify(aPayload) }, null, 2)
                    },
                    {
                        key: "finalise",
                        tab: this.getText("apiTabCallFinalise"),
                        description: this.getText("apiCallFinalise"),
                        method: "PATCH",
                        state: "Warning",
                        endpoint: sLogsPath && `${sLogsPath}/{ID}`,
                        payloadHint: false,
                        display: JSON.stringify(oFinalise, null, 2),
                        body: JSON.stringify(oFinalise, null, 2)
                    }
                ]
            });

            this._oApiDialog ??= await this.loadFragment({ name: "com.hrpath.log.monitor.cockpit.fragment.IntegrationApiDialog" });
            this._oApiDialog.open();
        },

        /** The service-relative paths of the ingestion API; empty when the backend cannot supply them. */
        async _requestApiPaths() {
            const oOperation = this.getView().getModel().bindContext("/integrationApiPath(...)");
            try {
                await oOperation.execute();
                return oOperation.getBoundContext().getObject() ?? {};
            } catch {
                return {};
            } finally {
                oOperation.destroy();
            }
        },

        onCopyApiEndpoint(oEvent) {
            const oCall = oEvent.getSource().getBindingContext("apiSample");
            this.copyToClipboard(oCall.getProperty("endpoint"), "apiEndpointCopied", "apiEndpointCopyFailed");
        },

        onCopyApiSample(oEvent) {
            const oCall = oEvent.getSource().getBindingContext("apiSample");
            this.copyToClipboard(oCall.getProperty("body"), "apiSampleCopied", "apiSampleCopyFailed");
        },

        onCloseApiDialog() {
            this._oApiDialog.close();
        }
    });
});
