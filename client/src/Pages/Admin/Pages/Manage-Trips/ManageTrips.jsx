import { useState, useEffect, useCallback } from "react";
import {
  Table,
  Input,
  Select,
  Button,
  Modal,
  Form,
  Popconfirm,
  Tag,
  Space,
  message,
  Row,
  Col,
  Card,
  Typography,
  DatePicker,
} from "antd";
import {
  SearchOutlined,
  EditOutlined,
  DeleteOutlined,
  ReloadOutlined,
  DownloadOutlined,
} from "@ant-design/icons";
import dayjs from "dayjs";
import api from "../../../../../services/API/Api/api";

const { Title, Text } = Typography;
const { RangePicker } = DatePicker;

const TRIP_STATE_COLORS = {
  ACTIVE: "blue",
  COMPLETED: "cyan",
  CLOSED: "green",
  CANCELLED: "red",
};

const TYPE_LABELS = {
  external_delivery: "External",
  internal_transfer: "Internal",
};

export default function ManageTrips() {
  const [trips, setTrips] = useState([]);
  const [loading, setLoading] = useState(false);
  const [pagination, setPagination] = useState({ current: 1, pageSize: 20, total: 0 });

  // Search & Filters
  const [searchText, setSearchText] = useState("");
  const [appliedSearch, setAppliedSearch] = useState("");
  const [tripStateFilter, setTripStateFilter] = useState("");
  const [typeFilter, setTypeFilter] = useState("");
  const [materialTypeFilter, setMaterialTypeFilter] = useState("");
  const [purposeFilter, setPurposeFilter] = useState("");
  const [plantFilter, setPlantFilter] = useState("");
  const [locationFilter, setLocationFilter] = useState("");
  const [factories, setFactories] = useState([]);

  // Edit Modal
  const [editingTrip, setEditingTrip] = useState(null);
  const [saving, setSaving] = useState(false);
  const [exporting, setExporting] = useState(false);
  const [exportOpen, setExportOpen] = useState(false);
  const [exportPlant, setExportPlant] = useState("");
  const [exportType, setExportType] = useState("");
  const [exportPurpose, setExportPurpose] = useState("");
  const [exportTransporters, setExportTransporters] = useState([]);
  const [exportCustomers, setExportCustomers] = useState([]);
  const [exportRange, setExportRange] = useState(() => [
    dayjs().startOf("month"),
    dayjs().endOf("month"),
  ]);
  const [customerOptions, setCustomerOptions] = useState([]);
  const [customersLoading, setCustomersLoading] = useState(false);
  const [transporterOptions, setTransporterOptions] = useState([]);
  const [transportersLoading, setTransportersLoading] = useState(false);
  const [form] = Form.useForm();

  const buildFilterParams = () => {
    const params = {};
    if (appliedSearch) params.search = appliedSearch;
    if (tripStateFilter) params.tripState = tripStateFilter;
    if (typeFilter) params.type = typeFilter;
    if (materialTypeFilter) params.materialType = materialTypeFilter;
    if (purposeFilter) params.purpose = purposeFilter;
    if (plantFilter) params.factoryId = plantFilter;
    if (locationFilter) params.location = locationFilter;
    return params;
  };

  const buildExportFilterParams = useCallback(() => {
    const params = {};
    if (exportPlant) params.factoryId = exportPlant;
    if (exportType) params.type = exportType;
    if (exportPurpose) params.purpose = exportPurpose;
    if (exportTransporters.length) params.transporter = exportTransporters.join(",");
    if (exportCustomers.length) params.customer = exportCustomers.join(",");
    if (exportRange?.[0]) params.from = exportRange[0].format("YYYY-MM-DD");
    if (exportRange?.[1]) params.to = exportRange[1].format("YYYY-MM-DD");
    return params;
  }, [exportPlant, exportType, exportPurpose, exportTransporters, exportCustomers, exportRange]);

  const openExportModal = () => {
    setExportPlant(plantFilter || "");
    setExportType(typeFilter || "");
    setExportPurpose(purposeFilter || "");
    setExportTransporters([]);
    setExportCustomers([]);
    setExportOpen(true);
  };

  const loadExportTransporters = useCallback(async () => {
    if (!exportPlant) {
      setTransporterOptions([]);
      return;
    }
    setTransportersLoading(true);
    try {
      const params = { factoryId: exportPlant };
      if (exportType) params.type = exportType;
      if (exportPurpose) params.purpose = exportPurpose;
      if (exportRange?.[0]) params.from = exportRange[0].format("YYYY-MM-DD");
      if (exportRange?.[1]) params.to = exportRange[1].format("YYYY-MM-DD");
      const { data } = await api.get("/admin/trips/transporters", { params });
      setTransporterOptions(
        (data?.transporters || []).map((t) => ({
          value: t.name,
          label: `${t.name} (${t.trips})`,
        }))
      );
    } catch (err) {
      setTransporterOptions([]);
      message.error(err?.response?.data?.message || "Transporter list load nahi hui");
    } finally {
      setTransportersLoading(false);
    }
  }, [exportPlant, exportType, exportPurpose, exportRange]);

  const loadExportCustomers = useCallback(async () => {
    if (!exportPlant) {
      setCustomerOptions([]);
      return;
    }
    setCustomersLoading(true);
    try {
      const params = { factoryId: exportPlant };
      if (exportType) params.type = exportType;
      if (exportPurpose) params.purpose = exportPurpose;
      if (exportTransporters.length) params.transporter = exportTransporters.join(",");
      if (exportRange?.[0]) params.from = exportRange[0].format("YYYY-MM-DD");
      if (exportRange?.[1]) params.to = exportRange[1].format("YYYY-MM-DD");
      const { data } = await api.get("/admin/trips/customers", { params });
      setCustomerOptions(
        (data?.customers || []).map((c) => ({
          value: c.name,
          label: `${c.name} (${c.trips})`,
        }))
      );
    } catch (err) {
      setCustomerOptions([]);
      message.error(err?.response?.data?.message || "Customer list load nahi hui");
    } finally {
      setCustomersLoading(false);
    }
  }, [exportPlant, exportType, exportPurpose, exportTransporters, exportRange]);

  useEffect(() => {
    if (!exportOpen) return;
    loadExportTransporters();
  }, [exportOpen, loadExportTransporters]);

  useEffect(() => {
    if (!exportOpen) return;
    loadExportCustomers();
  }, [exportOpen, loadExportCustomers]);

  const handleExportExcel = async () => {
    if (!exportPlant) {
      message.warning("Pehle plant select karo");
      return;
    }
    setExporting(true);
    try {
      const params = buildExportFilterParams();

      const res = await api.get("/admin/trips/export", {
        params,
        responseType: "blob",
      });
      const disposition = res.headers?.["content-disposition"] || "";
      const match = /filename="?([^"]+)"?/i.exec(disposition);
      const plantName = factories.find((f) => f.value === exportPlant)?.label || "plant";
      const safePlant = String(plantName).replace(/[^a-zA-Z0-9_-]+/g, "_");
      const safeTransporter = !exportTransporters.length
        ? "all-transporters"
        : exportTransporters.length === 1
          ? String(exportTransporters[0]).replace(/[^a-zA-Z0-9_-]+/g, "_")
          : `${exportTransporters.length}-transporters`;
      const safeCust = !exportCustomers.length
        ? "all-customers"
        : exportCustomers.length === 1
          ? String(exportCustomers[0]).replace(/[^a-zA-Z0-9_-]+/g, "_")
          : `${exportCustomers.length}-customers`;
      const filename =
        match?.[1] ||
        `${safePlant}-${safeTransporter}-${safeCust}-${exportRange?.[0]?.format("YYYY-MM") || "trips"}.xlsx`;
      const blob = new Blob([res.data], {
        type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      });
      const url = URL.createObjectURL(blob);
      const a = Object.assign(document.createElement("a"), { href: url, download: filename });
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
      message.success("Detailed Excel downloaded");
      setExportOpen(false);
    } catch (err) {
      let msg = "Export failed";
      const data = err?.response?.data;
      if (data instanceof Blob) {
        try {
          const text = await data.text();
          const parsed = JSON.parse(text);
          msg = parsed?.message || msg;
        } catch {}
      } else if (data?.message) {
        msg = data.message;
      }
      message.error(msg);
    } finally {
      setExporting(false);
    }
  };

  const fetchTrips = useCallback(
    async (page = 1, pageSize = 20) => {
      setLoading(true);
      try {
        const params = { page, limit: pageSize, ...buildFilterParams() };

        const { data } = await api.get("/admin/trips", { params });
        if (data?.success) {
          setTrips(data.trips || []);
          setPagination({
            current: data.pagination?.page || page,
            pageSize: data.pagination?.limit || pageSize,
            total: data.pagination?.total || 0,
          });
        }
      } catch (err) {
        message.error(err?.response?.data?.message || "Failed to fetch trips");
      } finally {
        setLoading(false);
      }
    },
    [appliedSearch, tripStateFilter, typeFilter, materialTypeFilter, purposeFilter, plantFilter, locationFilter]
  );

  useEffect(() => {
    api.get("/factories")
      .then(({ data }) => {
        const list = data?.factories || data?.data || (Array.isArray(data) ? data : []);
        setFactories(list.map((f) => ({ value: f._id, label: f.name })));
      })
      .catch(() => {});
  }, []);

  useEffect(() => {
    fetchTrips(1, pagination.pageSize);
  }, [fetchTrips]);

  const handleSearch = () => {
    setAppliedSearch(searchText.trim());
  };

  const handleResetFilters = () => {
    setSearchText("");
    setAppliedSearch("");
    setTripStateFilter("");
    setTypeFilter("");
    setMaterialTypeFilter("");
    setPurposeFilter("");
    setPlantFilter("");
    setLocationFilter("");
  };

  const openEditModal = (record) => {
    setEditingTrip(record);
    const mat = record.materials?.[0] || {};
    form.setFieldsValue({
      vehicleNumber: record.vehicleNumber || record.vehicleId?.vehicleNumber || "",
      vehicleType: record.vehicleType || record.vehicleId?.typeOfVehicle || "",
      transporter: record.transporter || record.vehicleId?.transporterName || "",
      driverName: record.driverName || record.driverId?.driverName || "",
      driverContact: record.driverContact || record.driverId?.driverContact || "",
      purpose: record.purpose || "",
      materialType: record.materialType || mat.name || "",
      material: record.material || mat.material || "",
      quantity: record.quantity ?? mat.quantity ?? "",
      supplier: record.supplier || mat.supplier || "",
      customer: record.customer || mat.customer || "",
      invoiceNo: record.invoiceNo || mat.invoiceNo || "",
      invoiceAmount: record.invoiceAmount ?? mat.invoiceAmount ?? "",
      destination: record.destination || record.externalDestination || record.destinationFactoryId?.name || "",
      tripState: record.tripState || "",
      status: record.status || "",
      location: record.location || "",
      loadStatus: record.loadStatus || "",
    });
  };

  const handleSaveEdit = async () => {
    try {
      const values = await form.validateFields();
      setSaving(true);
      const { data } = await api.patch(`/admin/trips/${editingTrip._id}`, values);
      if (data?.success) {
        message.success("Trip updated successfully");
        setEditingTrip(null);
        fetchTrips(pagination.current, pagination.pageSize);
      }
    } catch (err) {
      if (err?.errorFields) return;
      message.error(err?.response?.data?.message || "Failed to update trip");
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (tripId) => {
    try {
      const { data } = await api.delete(`/admin/trips/${tripId}`);
      if (data?.success) {
        message.success("Trip deleted successfully");
        fetchTrips(pagination.current, pagination.pageSize);
      }
    } catch (err) {
      message.error(err?.response?.data?.message || "Failed to delete trip");
    }
  };

  const columns = [
    {
      title: "Vehicle No.",
      key: "vehicleNumber",
      fixed: "left",
      width: 130,
      render: (_, r) => <Text strong>{r.vehicleNumber || r.vehicleId?.vehicleNumber || "-"}</Text>,
    },
    {
      title: "Type",
      key: "type",
      width: 110,
      render: (_, r) =>
        r.isIntraPlant ? (
          <Tag color="purple">Intra-Plant</Tag>
        ) : (
          <Tag color="geekblue">{TYPE_LABELS[r.type] || r.type}</Tag>
        ),
    },
    {
      title: "State",
      dataIndex: "tripState",
      key: "tripState",
      width: 110,
      render: (val) => <Tag color={TRIP_STATE_COLORS[val] || "default"}>{val}</Tag>,
    },
    {
      title: "Purpose",
      dataIndex: "purpose",
      key: "purpose",
      width: 95,
    },
    {
      title: "Material",
      key: "material",
      width: 150,
      render: (_, r) => {
        const mat = r.materials?.[0];
        const mType = r.materialType || mat?.name || "-";
        const mDesc = r.material || mat?.material || "";
        return (
          <div>
            <div>{mType}</div>
            {mDesc && <Text type="secondary" style={{ fontSize: 12 }}>{mDesc}</Text>}
          </div>
        );
      },
    },
    {
      title: "Source → Destination",
      key: "route",
      width: 220,
      render: (_, r) => {
        const src = r.sourceFactoryId?.name || "-";
        const dst = r.destinationFactoryId?.name || r.destination || "-";
        return `${src} → ${dst}`;
      },
    },
    {
      title: "Driver",
      key: "driver",
      width: 140,
      render: (_, r) => {
        const dName = r.driverName || r.driverId?.driverName || r.driverId?.name || "-";
        const dPhone = r.driverContact || r.driverId?.driverContact || r.driverId?.phone || "";
        return (
          <div>
            <div>{dName}</div>
            {dPhone && (
              <Text type="secondary" style={{ fontSize: 12 }}>
                {dPhone}
              </Text>
            )}
          </div>
        );
      },
    },
    {
      title: "Invoice No.",
      key: "invoiceNo",
      width: 130,
      render: (_, r) => r.invoiceNo || r.materials?.[0]?.invoiceNo || "-",
    },
    {
      title: "Created",
      dataIndex: "createdAt",
      key: "createdAt",
      width: 150,
      render: (v) => (v ? new Date(v).toLocaleString("en-IN") : "-"),
    },
    {
      title: "Actions",
      key: "actions",
      fixed: "right",
      width: 130,
      render: (_, record) => (
        <Space size="small">
          <Button
            size="small"
            icon={<EditOutlined />}
            onClick={() => openEditModal(record)}
          />
          <Popconfirm
            title="Delete this trip?"
            description="This action cannot be undone."
            onConfirm={() => handleDelete(record._id)}
            okText="Delete"
            okButtonProps={{ danger: true }}
          >
            <Button size="small" danger icon={<DeleteOutlined />} />
          </Popconfirm>
        </Space>
      ),
    },
  ];

  return (
    <div style={{ padding: "8px 0" }}>
      <Card style={{ marginBottom: 16 }}>
        <Row justify="space-between" align="middle" style={{ marginBottom: 12 }}>
          <Col>
            <Title level={4} style={{ margin: 0 }}>
              System Admin — All Trips Management
            </Title>
            <Text type="secondary">
              Search, filter, edit, or delete any trip entry across all factories
            </Text>
          </Col>
          <Col>
            <Space>
              <Button
                type="primary"
                icon={<DownloadOutlined />}
                onClick={openExportModal}
              >
                Export Excel
              </Button>
              <Button
                icon={<ReloadOutlined />}
                onClick={() => fetchTrips(pagination.current, pagination.pageSize)}
              >
                Refresh
              </Button>
            </Space>
          </Col>
        </Row>

        <Row gutter={[10, 10]} align="middle">
          <Col xs={24} sm={10} md={7}>
            <Input
              placeholder="Search vehicle, driver, invoice, supplier, customer..."
              value={searchText}
              onChange={(e) => setSearchText(e.target.value)}
              onPressEnter={handleSearch}
              allowClear
            />
          </Col>
          <Col xs={12} sm={6} md={3}>
            <Select
              placeholder="Trip State"
              value={tripStateFilter || undefined}
              onChange={(v) => setTripStateFilter(v || "")}
              allowClear
              style={{ width: "100%" }}
              options={[
                { value: "ACTIVE", label: "ACTIVE" },
                { value: "COMPLETED", label: "COMPLETED" },
                { value: "CLOSED", label: "CLOSED" },
                { value: "CANCELLED", label: "CANCELLED" },
              ]}
            />
          </Col>
          <Col xs={12} sm={6} md={3}>
            <Select
              placeholder="Trip Type"
              value={typeFilter || undefined}
              onChange={(v) => setTypeFilter(v || "")}
              allowClear
              style={{ width: "100%" }}
              options={[
                { value: "external_delivery", label: "External" },
                { value: "internal_transfer", label: "Internal" },
                { value: "intra_plant", label: "Intra-Plant" },
              ]}
            />
          </Col>
          <Col xs={12} sm={6} md={3}>
            <Select
              placeholder="Material"
              value={materialTypeFilter || undefined}
              onChange={(v) => setMaterialTypeFilter(v || "")}
              allowClear
              style={{ width: "100%" }}
              options={[
                { value: "RM", label: "RM" },
                { value: "FG", label: "FG" },
                { value: "Scrap", label: "Scrap" },
                { value: "NewMachines", label: "New Machines" },
                { value: "Others", label: "Others" },
              ]}
            />
          </Col>
          <Col xs={12} sm={6} md={3}>
            <Select
              placeholder="Purpose"
              value={purposeFilter || undefined}
              onChange={(v) => setPurposeFilter(v || "")}
              allowClear
              style={{ width: "100%" }}
              options={[
                { value: "Pickup", label: "Pickup" },
                { value: "Delivery", label: "Delivery" },
              ]}
            />
          </Col>
          <Col xs={12} sm={6} md={4}>
            <Select
              placeholder="Plant / Factory"
              value={plantFilter || undefined}
              onChange={(v) => setPlantFilter(v || "")}
              allowClear
              showSearch
              optionFilterProp="label"
              style={{ width: "100%" }}
              options={factories}
            />
          </Col>
          <Col xs={12} sm={6} md={3}>
            <Select
              placeholder="Location"
              value={locationFilter || undefined}
              onChange={(v) => setLocationFilter(v || "")}
              allowClear
              style={{ width: "100%" }}
              options={[
                { value: "inside_factory", label: "Inside Factory" },
                { value: "enroute", label: "Enroute" },
                { value: "outside_factory", label: "Outside Factory" },
              ]}
            />
          </Col>
          <Col xs={24} md={5}>
            <Space>
              <Button type="primary" icon={<SearchOutlined />} onClick={handleSearch}>
                Search
              </Button>
              <Button onClick={handleResetFilters}>Reset</Button>
            </Space>
          </Col>
        </Row>
      </Card>

      <Card>
        <Table
          rowKey="_id"
          columns={columns}
          dataSource={trips}
          loading={loading}
          scroll={{ x: 1300 }}
          pagination={{
            current: pagination.current,
            pageSize: pagination.pageSize,
            total: pagination.total,
            showSizeChanger: true,
            showTotal: (t) => `Total ${t} trips`,
            onChange: (page, pageSize) => fetchTrips(page, pageSize),
          }}
        />
      </Card>

      <Modal
        title="Export Detailed Excel"
        open={exportOpen}
        onCancel={() => setExportOpen(false)}
        onOk={handleExportExcel}
        confirmLoading={exporting}
        okText="Download Excel"
        okButtonProps={{ icon: <DownloadOutlined /> }}
        width={600}
        destroyOnClose
      >
        <Text type="secondary" style={{ display: "block", marginBottom: 16 }}>
          Date range pehle set karo, phir transporter / customer multiple select kar sakte ho. Blank = All. Selected sab ka combined Excel aayega.
        </Text>
        <Row gutter={[12, 12]}>
          <Col span={24}>
            <div style={{ marginBottom: 6, fontWeight: 600 }}>Plant / Factory</div>
            <Select
              placeholder="Select plant"
              value={exportPlant || undefined}
              onChange={(v) => {
                setExportPlant(v || "");
                setExportTransporters([]);
                setExportCustomers([]);
              }}
              showSearch
              optionFilterProp="label"
              style={{ width: "100%" }}
              options={factories}
            />
          </Col>
          <Col xs={24} sm={12}>
            <div style={{ marginBottom: 6, fontWeight: 600 }}>Trip Type</div>
            <Select
              value={exportType || "all"}
              onChange={(v) => {
                setExportType(!v || v === "all" ? "" : v);
                setExportTransporters([]);
                setExportCustomers([]);
              }}
              style={{ width: "100%" }}
              options={[
                { value: "all", label: "All Types (External + Internal + Intra)" },
                { value: "external_delivery", label: "External Delivery" },
                { value: "internal_transfer", label: "Internal Transfer" },
                { value: "intra_plant", label: "Intra-Plant" },
              ]}
            />
          </Col>
          <Col xs={24} sm={12}>
            <div style={{ marginBottom: 6, fontWeight: 600 }}>Purpose</div>
            <Select
              value={exportPurpose || "all"}
              onChange={(v) => {
                setExportPurpose(!v || v === "all" ? "" : v);
                setExportTransporters([]);
                setExportCustomers([]);
              }}
              style={{ width: "100%" }}
              options={[
                { value: "all", label: "All Purpose" },
                { value: "Pickup", label: "Pickup" },
                { value: "Delivery", label: "Delivery" },
              ]}
            />
          </Col>
          <Col span={24}>
            <div style={{ marginBottom: 6, fontWeight: 600 }}>Date Range</div>
            <RangePicker
              value={exportRange}
              onChange={(v) => {
                setExportRange(v);
                setExportTransporters([]);
                setExportCustomers([]);
              }}
              style={{ width: "100%" }}
              allowClear={false}
            />
          </Col>
          <Col span={24}>
            <div style={{ marginBottom: 6, fontWeight: 600 }}>Transporter (multi-select)</div>
            <Select
              mode="multiple"
              allowClear
              showSearch
              optionFilterProp="label"
              loading={transportersLoading}
              value={exportTransporters}
              onChange={(v) => {
                setExportTransporters(v || []);
                setExportCustomers([]);
              }}
              filterOption={(input, option) =>
                String(option?.label || "").toLowerCase().includes(String(input || "").toLowerCase())
              }
              notFoundContent={transportersLoading ? "Loading..." : "No transporter in this range"}
              style={{ width: "100%" }}
              maxTagCount="responsive"
              options={transporterOptions}
              placeholder="All Transporters (ya multiple select)"
            />
            {!transportersLoading && exportPlant && transporterOptions.length === 0 ? (
              <Text type="secondary" style={{ fontSize: 12, display: "block", marginTop: 6 }}>
                Is plant/date pe transporter name blank hai — blank chhodo for All.
              </Text>
            ) : null}
          </Col>
          <Col span={24}>
            <div style={{ marginBottom: 6, fontWeight: 600 }}>Customer (multi-select)</div>
            <Select
              mode="multiple"
              allowClear
              showSearch
              optionFilterProp="label"
              loading={customersLoading}
              value={exportCustomers}
              onChange={(v) => setExportCustomers(v || [])}
              filterOption={(input, option) =>
                String(option?.label || "").toLowerCase().includes(String(input || "").toLowerCase())
              }
              notFoundContent={customersLoading ? "Loading..." : "No customer in this range"}
              style={{ width: "100%" }}
              maxTagCount="responsive"
              options={customerOptions}
              placeholder="All Customers (ya multiple select)"
            />
            {!customersLoading && exportPlant && customerOptions.length === 0 ? (
              <Text type="secondary" style={{ fontSize: 12, display: "block", marginTop: 6 }}>
                Is filter pe customer list khali hai — blank chhodo for All.
              </Text>
            ) : null}
          </Col>
        </Row>
      </Modal>

      <Modal
        title={`Edit Trip — ${editingTrip?.vehicleNumber || editingTrip?.vehicleId?.vehicleNumber || ""}`}
        open={!!editingTrip}
        onCancel={() => setEditingTrip(null)}
        onOk={handleSaveEdit}
        confirmLoading={saving}
        okText="Save Changes"
        width={720}
      >
        <Form form={form} layout="vertical">
          <Row gutter={12}>
            <Col xs={24} sm={8}>
              <Form.Item name="vehicleNumber" label="Vehicle Number" rules={[{ required: true }]}>
                <Input />
              </Form.Item>
            </Col>
            <Col xs={24} sm={8}>
              <Form.Item name="vehicleType" label="Vehicle Type">
                <Input />
              </Form.Item>
            </Col>
            <Col xs={24} sm={8}>
              <Form.Item name="transporter" label="Transporter">
                <Input />
              </Form.Item>
            </Col>
            <Col xs={24} sm={12}>
              <Form.Item name="driverName" label="Driver Name">
                <Input />
              </Form.Item>
            </Col>
            <Col xs={24} sm={12}>
              <Form.Item name="driverContact" label="Driver Contact">
                <Input />
              </Form.Item>
            </Col>
            <Col xs={24} sm={8}>
              <Form.Item name="purpose" label="Purpose">
                <Select
                  options={[
                    { value: "Pickup", label: "Pickup" },
                    { value: "Delivery", label: "Delivery" },
                  ]}
                />
              </Form.Item>
            </Col>
            <Col xs={24} sm={8}>
              <Form.Item name="materialType" label="Material Type">
                <Select
                  options={[
                    { value: "RM", label: "RM" },
                    { value: "FG", label: "FG" },
                    { value: "Scrap", label: "Scrap" },
                    { value: "NewMachines", label: "NewMachines" },
                    { value: "Others", label: "Others" },
                  ]}
                />
              </Form.Item>
            </Col>
            <Col xs={24} sm={8}>
              <Form.Item name="quantity" label="Quantity">
                <Input />
              </Form.Item>
            </Col>
            <Col xs={24} sm={12}>
              <Form.Item name="material" label="Material Description">
                <Input />
              </Form.Item>
            </Col>
            <Col xs={24} sm={12}>
              <Form.Item name="destination" label="Destination">
                <Input />
              </Form.Item>
            </Col>
            <Col xs={24} sm={12}>
              <Form.Item name="supplier" label="Supplier">
                <Input />
              </Form.Item>
            </Col>
            <Col xs={24} sm={12}>
              <Form.Item name="customer" label="Customer">
                <Input />
              </Form.Item>
            </Col>
            <Col xs={24} sm={12}>
              <Form.Item name="invoiceNo" label="Invoice No.">
                <Input />
              </Form.Item>
            </Col>
            <Col xs={24} sm={12}>
              <Form.Item name="invoiceAmount" label="Invoice Amount">
                <Input />
              </Form.Item>
            </Col>
            <Col xs={24} sm={8}>
              <Form.Item name="tripState" label="Trip State">
                <Select
                  options={[
                    { value: "ACTIVE", label: "ACTIVE" },
                    { value: "COMPLETED", label: "COMPLETED" },
                    { value: "CLOSED", label: "CLOSED" },
                    { value: "CANCELLED", label: "CANCELLED" },
                  ]}
                />
              </Form.Item>
            </Col>
            <Col xs={24} sm={8}>
              <Form.Item name="location" label="Location">
                <Select
                  options={[
                    { value: "outside_factory", label: "outside_factory" },
                    { value: "inside_factory", label: "inside_factory" },
                    { value: "enroute", label: "enroute" },
                  ]}
                />
              </Form.Item>
            </Col>
            <Col xs={24} sm={8}>
              <Form.Item name="loadStatus" label="Load Status">
                <Select
                  options={[
                    { value: "pending", label: "pending" },
                    { value: "loaded", label: "loaded" },
                    { value: "unloaded", label: "unloaded" },
                  ]}
                />
              </Form.Item>
            </Col>
          </Row>
        </Form>
      </Modal>
    </div>
  );
}
