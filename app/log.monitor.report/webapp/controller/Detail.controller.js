sap.ui.define([
    "sap/ui/core/mvc/Controller",
    "sap/ui/model/json/JSONModel",
    "sap/ui/model/Filter",
    "sap/ui/model/FilterOperator",
    "sap/ui/model/Sorter",
    "sap/ui/model/type/DateTime",
    "sap/m/MessageBox",
    "sap/m/MessageToast",
    "sap/ui/table/Column",
    "sap/m/Label",
    "sap/m/Text",
    "sap/m/ViewSettingsFilterItem",
    "sap/m/ViewSettingsItem",
    "sap/ui/export/Spreadsheet",
    "sap/ui/export/library",
    "com/hrpath/log/monitor/report/model/formatter"
], (Controller, JSONModel, Filter, FilterOperator, Sorter, DateTimeType, MessageBox, MessageToast, Column, Label, Text, ViewSettingsFilterItem, ViewSettingsItem, Spreadsheet, exportLibrary, formatter) => {
    "use strict";

    const EdmType = exportLibrary.EdmType;

    return Controller.extend("com.hrpath.log.monitor.report.controller.Detail", {
        formatter,
        DateTimeType,

        onInit() {
            this._aFields = [];
            this._mFieldFilters = {};
            this.getView().setModel(new JSONModel({ text: "", type: "" }), "detail");
            this.getView().setModel(new JSONModel({
                counts: {},
                hasFields: false,
                hasFieldFilters: false,
                fieldFiltersText: "",
                canReprocess: false,
                reprocessSelected: 0
            }), "view");
            this.getOwnerComponent().getRouter()
                .getRoute("RouteDetail")
                .attachPatternMatched(this._onRouteMatched, this);
        },

        async _onRouteMatched(oEvent) {
            const sLogId = oEvent.getParameter("arguments").logId;
            await this._load(sLogId);
        },

        async _load(sLogId) {
            const oPage = this.byId("detailPage");
            oPage.setBusy(true);
            try {
                const oView = this.getView();
                oView.bindElement({ path: `/IntegrationLogs(${sLogId})` });
                const oContext = oView.getElementBinding().getBoundContext();

                const [aRecords, sIntegrationId, bAllowReprocessing, sReprocessFieldId] = await Promise.all([
                    this._readRecords(sLogId),
                    oContext.requestProperty("integration_ID"),
                    oContext.requestProperty("integration/allowReprocessing"),
                    oContext.requestProperty("integration/reprocessField_ID")
                ]);
                this._sIntegrationId = sIntegrationId;

                oView.getModel("detail").setData(this._describePayload(aRecords));
                const aFields = await this._readFields(sIntegrationId);
                this._buildFieldsTable(aFields, aRecords);
                this._setupReprocessing(bAllowReprocessing, sReprocessFieldId, aFields);
            } catch (e) {
                MessageToast.show(this.getText("errorLoadingLogs"));
                console.error(e);
            } finally {
                oPage.setBusy(false);
            }
        },

        /** The log's payload records, every batch, in the order they were sent. */
        async _readRecords(sLogId) {
            const oBinding = this.getOwnerComponent().getModel().bindList(
                `/IntegrationLogs(${sLogId})/payloads`,
                undefined,
                new Sorter("sequence")
            );
            const aContexts = await oBinding.requestContexts(0, 1000);
            const aRecords = aContexts.map(oContext => JSON.parse(oContext.getProperty("content")));
            oBinding.destroy();
            return aRecords;
        },

        async _readFields(sIntegrationId) {
            const oFieldsBinding = this.getOwnerComponent().getModel().bindList(
                "/IntegrationFields",
                undefined,
                undefined,
                new Filter("integration_ID", FilterOperator.EQ, sIntegrationId)
            );
            const aContexts = await oFieldsBinding.requestContexts(0, 1000);
            const aFields = aContexts.map(oContext => oContext.getObject());
            oFieldsBinding.destroy();
            return aFields;
        },

        /** One column per declared field, one row per payload record. */
        _buildFieldsTable(aFields, aRecords) {
            const oTable = this.byId("fieldsTable");
            oTable.unbindRows();
            oTable.destroyColumns();
            this._resetFieldFilters(aFields);

            if (aFields.length === 0) return;

            // No width: the columns are variable-width and share the table evenly, which is
            // what a payload with an unknown number of fields needs
            aFields.forEach(oField => {
                oTable.addColumn(new Column({
                    label: new Label({ text: oField.label || oField.fieldName }),
                    sortProperty: oField.fieldName, // sorted by the table's own column menu
                    template: new Text({ text: `{logs>${oField.fieldName}}`, wrapping: false })
                }));
            });

            const aRows = aRecords.map(oRecord => Object.fromEntries(
                aFields.map(oField => [oField.fieldName, oRecord?.[oField.fieldName] ?? null])
            ));
            this.getView().setModel(new JSONModel({ rows: aRows }), "logs");

            oTable.bindRows({ path: "logs>/rows" });
            this._syncFieldsRowCount();
        },

        /**
         * The row mode caps the table at 15 rows but would keep empty ones for shorter
         * payloads, so the count of the rows currently matching the filters becomes the
         * row count as well — and the counter in the toolbar title.
         */
        _syncFieldsRowCount() {
            const oTable = this.byId("fieldsTable");
            const iCount = oTable.getBinding("rows")?.getLength() ?? 0;
            oTable.getRowMode().setRowCount(Math.min(iCount, 15));
            this.getView().getModel("view").setProperty("/counts/fieldsTable", iCount);
        },

        /* ---------- search and per-field filters over the payload rows ---------- */

        /** Drops the criteria of the previously shown log; the dialog is rebuilt on the next open. */
        _resetFieldFilters(aFields) {
            this._aFields = aFields;
            this._mFieldFilters = {};
            this.byId("fieldsSearch").setValue("");
            // Destroyed whole: emptying its items would leave the dialog reopening on the
            // filter page of the previous log, now without values
            this._oFieldFiltersDialog?.destroy();
            this._oFieldFiltersDialog = null;

            const oViewModel = this.getView().getModel("view");
            oViewModel.setProperty("/hasFields", aFields.length > 0);
            oViewModel.setProperty("/hasFieldFilters", false);
            oViewModel.setProperty("/counts/fieldsTable", 0);
            oViewModel.setProperty("/fieldFiltersText", this.getText("fieldFilters"));
        },

        onFieldsSearch() {
            this._filterFieldsTable();
        },

        /**
         * The search matches any declared field (OR); the values chosen for a field are an OR
         * of their own and every field adds an AND.
         */
        _filterFieldsTable() {
            const oBinding = this.byId("fieldsTable").getBinding("rows");
            if (!oBinding) return;

            const aFilters = [];
            const sQuery = this.byId("fieldsSearch").getValue().trim();
            if (sQuery && this._aFields.length > 0) {
                aFilters.push(new Filter({
                    filters: this._aFields.map(oField => new Filter({
                        path: oField.fieldName,
                        operator: FilterOperator.Contains,
                        value1: sQuery,
                        caseSensitive: false
                    })),
                    and: false
                }));
            }
            Object.entries(this._mFieldFilters).forEach(([sFieldName, aValues]) => {
                aFilters.push(new Filter({
                    filters: aValues.map(vValue => new Filter(sFieldName, FilterOperator.EQ, vValue)),
                    and: false
                }));
            });

            const iCriteria = Object.values(this._mFieldFilters).reduce((iSum, a) => iSum + a.length, 0);
            const oViewModel = this.getView().getModel("view");
            oViewModel.setProperty("/hasFieldFilters", aFilters.length > 0);
            oViewModel.setProperty("/fieldFiltersText", iCriteria === 0
                ? this.getText("fieldFilters")
                : this.getCountText("fieldFiltersActive", iCriteria));

            oBinding.filter(aFilters);
            // The selection is by row index, so rows leaving the table must not stay selected
            this._clearReprocessSelection();
            this._syncFieldsRowCount();
        },

        async onOpenFieldFilters() {
            this._oFieldFiltersDialog ??= await this.loadFragment({
                name: "com.hrpath.log.monitor.report.fragment.FieldFiltersDialog"
            });
            if (this._oFieldFiltersDialog.getFilterItems().length === 0) this._buildFieldFilterItems();
            this._oFieldFiltersDialog.open();
        },

        /** One filter page per declared field, listing the values its rows actually hold. */
        _buildFieldFilterItems() {
            const aRows = this.getView().getModel("logs")?.getProperty("/rows") ?? [];

            this._aFields.forEach(oField => {
                const mValues = new Map();
                aRows.forEach(oRow => {
                    const vValue = oRow[oField.fieldName];
                    if (vValue !== null && vValue !== undefined && vValue !== "") mValues.set(String(vValue), vValue);
                });
                if (mValues.size === 0) return;

                const sFieldKey = this._toControlIdPart(oField.fieldName);
                this._oFieldFiltersDialog.addFilterItem(new ViewSettingsFilterItem({
                    key: sFieldKey,
                    text: oField.label || oField.fieldName,
                    items: [...mValues.keys()].sort((a, b) => a.localeCompare(b, undefined, { numeric: true }))
                        .map(sText => {
                            const oItem = new ViewSettingsItem({ key: `${sFieldKey}:${sText}`, text: sText });
                            // The raw value keeps its type, so a numeric cell still matches its filter
                            oItem.data("fieldName", oField.fieldName);
                            oItem.data("value", mValues.get(sText));
                            return oItem;
                        })
                }));
            });
        },

        onConfirmFieldFilters(oEvent) {
            this._mFieldFilters = {};
            oEvent.getParameter("filterItems").forEach(oItem => {
                const sFieldName = oItem.data("fieldName");
                (this._mFieldFilters[sFieldName] ??= []).push(oItem.data("value"));
            });
            this._filterFieldsTable();
        },

        /* ---------- reprocessing of the selected rows ---------- */

        /**
         * Reprocessing is offered only when the log's integration allows it and declares the
         * payload field that identifies a record; that field's value is what gets sent.
         */
        _setupReprocessing(bAllowReprocessing, sReprocessFieldId, aFields) {
            this._oReprocessField = bAllowReprocessing
                ? aFields.find(oField => oField.ID === sReprocessFieldId)
                : undefined;
            this.getView().getModel("view").setProperty("/canReprocess", !!this._oReprocessField);
            this._clearReprocessSelection();
        },

        _clearReprocessSelection() {
            this.byId("fieldsTable").clearSelection();
            this.getView().getModel("view").setProperty("/reprocessSelected", 0);
        },

        onFieldsRowSelectionChange() {
            this.getView().getModel("view")
                .setProperty("/reprocessSelected", this.byId("fieldsTable").getSelectedIndices().length);
        },

        /** One call for the whole selection: the server takes the endpoint from the integration. */
        async onReprocess() {
            const oTable = this.byId("fieldsTable");
            const { fieldName: sKey, label: sLabel } = this._oReprocessField;
            const aRows = oTable.getSelectedIndices()
                .map(iIndex => oTable.getContextByIndex(iIndex)?.getObject())
                .filter(Boolean);
            if (aRows.length === 0) return;

            const aItems = aRows.map(oRow => ({ key: sKey, value: oRow[sKey] }));
            const iWithoutValue = aItems.filter(oItem => String(oItem.value ?? "").trim() === "").length;
            if (iWithoutValue > 0) {
                MessageBox.error(this.getCountText("reprocessMissingValue", iWithoutValue, [sLabel || sKey]));
                return;
            }

            const oPage = this.byId("detailPage");
            const oOperation = this.getView().getModel().bindContext("/reprocessLogs(...)");
            oOperation.setParameter("integrationID", this._sIntegrationId);
            oOperation.setParameter("items", aItems);
            oPage.setBusy(true);
            try {
                await oOperation.execute();
                MessageToast.show(this.getCountText("reprocessTriggered", aItems.length));
                this._clearReprocessSelection();
            } catch (oError) {
                MessageBox.error(oError.message);
            } finally {
                oOperation.destroy();
                oPage.setBusy(false);
            }
        },

        /* ---------- spreadsheet export of the displayed rows ---------- */

        /** One column per declared field, over the rows the table currently shows. */
        async onExportFields() {
            const oButton = this.byId("btnExportFields");
            oButton.setBusy(true);
            try {
                const oBinding = this.byId("fieldsTable").getBinding("rows");
                const aRows = (oBinding?.getContexts(0, oBinding.getLength()) ?? [])
                    .map(oContext => oContext.getObject());
                const oSheet = new Spreadsheet({
                    workbook: {
                        columns: this._aFields.map(oField => ({
                            label: oField.label || oField.fieldName,
                            property: oField.fieldName,
                            type: EdmType.String
                        }))
                    },
                    dataSource: aRows,
                    fileName: `${this.getText("exportFieldsFileName")}.xlsx`,
                    // The library is served from the SAPUI5 CDN, so the export worker would
                    // be cross-origin; the file is built on the main thread instead
                    worker: false
                });
                await oSheet.build();
                oSheet.destroy();
            } catch (e) {
                MessageToast.show(this.getText("exportFailed"));
                console.error(e);
            } finally {
                oButton.setBusy(false);
            }
        },

        _toControlIdPart(sFieldName) {
            return sFieldName.replace(/[^A-Za-z0-9]/g, "_");
        },

        /** The records as a collection, with how many the log holds. */
        _describePayload(aRecords) {
            if (aRecords.length === 0) return { text: "", type: this.getText("payloadEmpty") };
            return {
                text: JSON.stringify(aRecords, null, 2),
                type: this.getCountText("payloadArray", aRecords.length)
            };
        },

        async onCopyPayload() {
            try {
                await navigator.clipboard.writeText(this.getView().getModel("detail").getProperty("/text"));
                MessageToast.show(this.getText("payloadCopied"));
            } catch {
                MessageToast.show(this.getText("payloadCopyFailed"));
            }
        },

        getText(sKey, aArgs) {
            return this.getOwnerComponent().getModel("i18n").getResourceBundle().getText(sKey, aArgs);
        },

        // Picks "<key>_one" or "<key>_other" by count and passes the count as {0}
        getCountText(sKey, iCount, aMoreArgs = []) {
            return this.getText(`${sKey}_${iCount === 1 ? "one" : "other"}`, [iCount, ...aMoreArgs]);
        },

        onFullScreen() {
            this._getFCL().setLayout("MidColumnFullScreen");
        },

        onExitFullScreen() {
            this._getFCL().setLayout("TwoColumnsMidExpanded");
        },

        /**
         * Navigating back to the list, and not only collapsing the column, keeps the hash in
         * step with what is on screen: the route matches again the next time a log is opened —
         * the one just closed included — which is what reloads it. The layout comes with the
         * route, declared in the manifest.
         */
        onCloseColumn() {
            this.getOwnerComponent().getRouter().navTo("RouteMaster");
        },

        _getFCL() {
            return this.getOwnerComponent().getRootControl().byId("app");
        },

        _getFCLModel() {
            return this.getOwnerComponent().getModel("fcl");
        }
    });
});
