import { useCallback, useEffect, useMemo, useState } from "react";
import {
  Button,
  Card,
  Col,
  Form,
  Input,
  InputNumber,
  Modal,
  Popconfirm,
  Row,
  Select,
  Space,
  Switch,
  Table,
  Tag,
  Typography,
  message,
  Divider,
} from "antd";
import {
  PlusOutlined,
  ReloadOutlined,
  SendOutlined,
  EyeOutlined,
  EditOutlined,
  DeleteOutlined,
} from "@ant-design/icons";
import dayjs from "dayjs";
import api from "../../../../../services/API/Api/api";

const { Title, Text } = Typography;

const emptyRecipient = () => ({ email: "", name: "", type: "to", sortOrder: 0 });
const emptyPlant = () => ({ factoryId: undefined, sectionTitle: "", sortOrder: 0 });

export default function AutoVehicleTrip() {
  const [configs, setConfigs] = useState([]);
  const [factories, setFactories] = useState([]);
  const [loading, setLoading] = useState(false);
  const [modalOpen, setModalOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [editing, setEditing] = useState(null);
  const [previewOpen, setPreviewOpen] = useState(false);
  const [previewHtml, setPreviewHtml] = useState("");
  const [previewSubject, setPreviewSubject] = useState("");
  const [sendingId, setSendingId] = useState(null);
  const [form] = Form.useForm();

  const factoryMap = useMemo(() => {
    const m = new Map();
    for (const f of factories) m.set(f.value, f);
    return m;
  }, [factories]);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const [cfgRes, facRes] = await Promise.all([
        api.get("/auto-vehicle-trip/configs"),
        api.get("/auto-vehicle-trip/factories"),
      ]);
      setConfigs(cfgRes.data?.configs || []);
      setFactories(facRes.data?.factories || []);
    } catch (err) {
      message.error(err?.response?.data?.message || "Load failed");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const openCreate = () => {
    setEditing(null);
    form.setFieldsValue({
      name: "",
      enabled: true,
      greeting: "Dear Sir,",
      introText:
        "Please find attached the day and night shift trip data for the interunit vehicles dated {{date}}.",
      signOffName: "",
      scheduleHour: 9,
      scheduleMinute: 0,
      plants: [emptyPlant()],
      recipients: [{ ...emptyRecipient(), type: "to", sortOrder: 0 }],
    });
    setModalOpen(true);
  };

  const openEdit = (record) => {
    setEditing(record);
    form.setFieldsValue({
      name: record.name,
      enabled: record.enabled !== false,
      greeting: record.greeting || "Dear Sir,",
      introText: record.introText,
      signOffName: record.signOffName || "",
      scheduleHour: record.scheduleHour ?? 9,
      scheduleMinute: record.scheduleMinute ?? 0,
      plants: (record.plants || []).map((p, i) => ({
        factoryId: p.factoryId?._id || p.factoryId,
        sectionTitle: p.sectionTitle || "",
        sortOrder: p.sortOrder ?? i,
      })),
      recipients: (record.recipients || []).map((r, i) => ({
        email: r.email,
        name: r.name || "",
        type: r.type || "to",
        sortOrder: r.sortOrder ?? i,
      })),
    });
    setModalOpen(true);
  };

  const handleSave = async () => {
    try {
      const values = await form.validateFields();
      const plants = (values.plants || [])
        .filter((p) => p?.factoryId)
        .map((p, i) => ({
          factoryId: p.factoryId,
          sectionTitle: p.sectionTitle || "",
          sortOrder: Number.isFinite(Number(p.sortOrder)) ? Number(p.sortOrder) : i,
        }));
      const recipients = (values.recipients || [])
        .filter((r) => String(r?.email || "").trim())
        .map((r, i) => ({
          email: String(r.email).trim().toLowerCase(),
          name: r.name || "",
          type: r.type || "to",
          sortOrder: Number.isFinite(Number(r.sortOrder)) ? Number(r.sortOrder) : i,
        }));

      if (!plants.length) {
        message.warning("Kam se kam 1 plant select karo");
        return;
      }
      if (!recipients.some((r) => r.type === "to")) {
        message.warning("Kam se kam 1 To email chahiye");
        return;
      }

      setSaving(true);
      const body = {
        name: values.name,
        enabled: values.enabled !== false,
        greeting: values.greeting,
        introText: values.introText,
        signOffName: values.signOffName,
        scheduleHour: values.scheduleHour,
        scheduleMinute: values.scheduleMinute,
        plants,
        recipients,
      };

      if (editing?._id) {
        await api.put(`/auto-vehicle-trip/configs/${editing._id}`, body);
        message.success("Mail set updated");
      } else {
        await api.post("/auto-vehicle-trip/configs", body);
        message.success("Mail set created");
      }
      setModalOpen(false);
      load();
    } catch (err) {
      if (err?.errorFields) return;
      message.error(err?.response?.data?.message || "Save failed");
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (id) => {
    try {
      await api.delete(`/auto-vehicle-trip/configs/${id}`);
      message.success("Deleted");
      load();
    } catch (err) {
      message.error(err?.response?.data?.message || "Delete failed");
    }
  };

  const handlePreview = async (record) => {
    try {
      const date = dayjs().subtract(1, "day").format("YYYY-MM-DD");
      const { data } = await api.get(`/auto-vehicle-trip/configs/${record._id}/preview`, {
        params: { date },
      });
      setPreviewSubject(data?.subject || "");
      setPreviewHtml(data?.html || "");
      setPreviewOpen(true);
    } catch (err) {
      message.error(err?.response?.data?.message || "Preview failed");
    }
  };

  const handleSendNow = async (record) => {
    setSendingId(record._id);
    try {
      const date = dayjs().subtract(1, "day").format("YYYY-MM-DD");
      await api.post(`/auto-vehicle-trip/configs/${record._id}/send`, { date });
      message.success("Mail sent (yesterday IST data)");
      load();
    } catch (err) {
      message.error(err?.response?.data?.message || "Send failed");
    } finally {
      setSendingId(null);
    }
  };

  const columns = [
    {
      title: "Mail Set",
      dataIndex: "name",
      render: (v, r) => (
        <Space direction="vertical" size={0}>
          <Text strong>{v}</Text>
          <Text type="secondary" style={{ fontSize: 12 }}>
            {r.enabled ? "Enabled" : "Paused"} · {String(r.scheduleHour).padStart(2, "0")}:
            {String(r.scheduleMinute).padStart(2, "0")} IST
          </Text>
        </Space>
      ),
    },
    {
      title: "Plants",
      key: "plants",
      render: (_, r) => (
        <Space wrap size={[4, 4]}>
          {(r.plants || []).map((p) => (
            <Tag key={String(p._id || p.factoryId?._id || p.factoryId)} color="blue">
              {p.sectionTitle || p.factoryId?.name || "Plant"}
            </Tag>
          ))}
        </Space>
      ),
    },
    {
      title: "Recipients",
      key: "recipients",
      render: (_, r) => {
        const list = [...(r.recipients || [])].sort(
          (a, b) => (a.sortOrder ?? 0) - (b.sortOrder ?? 0)
        );
        return (
          <Space direction="vertical" size={2}>
            {list.map((x) => (
              <Text key={`${x.type}-${x.email}`} style={{ fontSize: 12 }}>
                <Tag
                  color={x.type === "to" ? "green" : x.type === "cc" ? "gold" : "default"}
                  style={{ marginRight: 6 }}
                >
                  {String(x.type || "to").toUpperCase()}
                </Tag>
                {x.email}
              </Text>
            ))}
          </Space>
        );
      },
    },
    {
      title: "Last Sent",
      key: "last",
      width: 140,
      render: (_, r) =>
        r.lastSentForDate ? (
          <Text style={{ fontSize: 12 }}>{r.lastSentForDate}</Text>
        ) : (
          <Text type="secondary">—</Text>
        ),
    },
    {
      title: "Actions",
      key: "actions",
      width: 220,
      render: (_, r) => (
        <Space wrap>
          <Button size="small" icon={<EyeOutlined />} onClick={() => handlePreview(r)}>
            Preview
          </Button>
          <Button
            size="small"
            type="primary"
            icon={<SendOutlined />}
            loading={sendingId === r._id}
            onClick={() => handleSendNow(r)}
          >
            Send Now
          </Button>
          <Button size="small" icon={<EditOutlined />} onClick={() => openEdit(r)} />
          <Popconfirm title="Delete this mail set?" onConfirm={() => handleDelete(r._id)}>
            <Button size="small" danger icon={<DeleteOutlined />} />
          </Popconfirm>
        </Space>
      ),
    },
  ];

  return (
    <div style={{ padding: "8px 0" }}>
      <Card style={{ marginBottom: 16 }}>
        <Row justify="space-between" align="middle" gutter={[12, 12]}>
          <Col>
            <Title level={4} style={{ margin: 0 }}>
              Auto Vehicle Trip
            </Title>
            <Text type="secondary">
              Alag-alag mail sets banao: kaunse plants, kis sequence mein To / CC / BCC, aur kab auto
              bhejna hai. Reason sirf wahi jahan data maujood hai — koi field force nahi.
            </Text>
          </Col>
          <Col>
            <Space>
              <Button icon={<ReloadOutlined />} onClick={load} loading={loading}>
                Refresh
              </Button>
              <Button type="primary" icon={<PlusOutlined />} onClick={openCreate}>
                New Mail Set
              </Button>
            </Space>
          </Col>
        </Row>
      </Card>

      <Card>
        <Table
          rowKey="_id"
          loading={loading}
          columns={columns}
          dataSource={configs}
          pagination={false}
          locale={{ emptyText: "Abhi koi mail set nahi — New Mail Set se shuru karo" }}
        />
      </Card>

      <Modal
        title={editing ? "Edit Mail Set" : "New Mail Set"}
        open={modalOpen}
        onCancel={() => setModalOpen(false)}
        onOk={handleSave}
        confirmLoading={saving}
        width={820}
        okText="Save"
        destroyOnClose
      >
        <Form form={form} layout="vertical">
          <Row gutter={12}>
            <Col xs={24} md={14}>
              <Form.Item
                name="name"
                label="Mail Set Name"
                rules={[{ required: true, message: "Name required" }]}
              >
                <Input placeholder="e.g. PGTL + NGM Daily" />
              </Form.Item>
            </Col>
            <Col xs={12} md={5}>
              <Form.Item name="enabled" label="Enabled" valuePropName="checked">
                <Switch />
              </Form.Item>
            </Col>
            <Col xs={12} md={5}>
              <Form.Item label="Send time (IST)">
                <Space.Compact style={{ width: "100%" }}>
                  <Form.Item name="scheduleHour" noStyle>
                    <InputNumber min={0} max={23} style={{ width: "50%" }} />
                  </Form.Item>
                  <Form.Item name="scheduleMinute" noStyle>
                    <InputNumber min={0} max={59} style={{ width: "50%" }} />
                  </Form.Item>
                </Space.Compact>
              </Form.Item>
            </Col>
          </Row>

          <Form.Item name="greeting" label="Greeting">
            <Input />
          </Form.Item>
          <Form.Item
            name="introText"
            label="Intro line"
            extra="{{date}} = report date (DD/MM/YYYY)"
          >
            <Input.TextArea rows={2} />
          </Form.Item>
          <Form.Item name="signOffName" label="Sign-off name">
            <Input placeholder="e.g. Mahesh Mote" />
          </Form.Item>

          <Divider orientation="left">Plants (mail sections)</Divider>
          <Form.List name="plants">
            {(fields, { add, remove }) => (
              <>
                {fields.map((field, index) => (
                  <Row key={field.key} gutter={8} align="middle" style={{ marginBottom: 8 }}>
                    <Col xs={24} md={9}>
                      <Form.Item
                        {...field}
                        name={[field.name, "factoryId"]}
                        rules={[{ required: true, message: "Plant" }]}
                        style={{ marginBottom: 0 }}
                      >
                        <Select
                          showSearch
                          optionFilterProp="label"
                          placeholder="Select plant"
                          options={factories}
                          onChange={(val) => {
                            const fac = factoryMap.get(val);
                            const plants = form.getFieldValue("plants") || [];
                            if (fac && !plants[index]?.sectionTitle) {
                              plants[index] = {
                                ...plants[index],
                                factoryId: val,
                                sectionTitle: `INTERUNIT VEHICLES DETAILS (${fac.name})`,
                              };
                              form.setFieldsValue({ plants: [...plants] });
                            }
                          }}
                        />
                      </Form.Item>
                    </Col>
                    <Col xs={24} md={9}>
                      <Form.Item
                        {...field}
                        name={[field.name, "sectionTitle"]}
                        style={{ marginBottom: 0 }}
                      >
                        <Input placeholder="Section title in mail" />
                      </Form.Item>
                    </Col>
                    <Col xs={12} md={3}>
                      <Form.Item
                        {...field}
                        name={[field.name, "sortOrder"]}
                        style={{ marginBottom: 0 }}
                      >
                        <InputNumber placeholder="Order" style={{ width: "100%" }} />
                      </Form.Item>
                    </Col>
                    <Col xs={12} md={3}>
                      <Button danger block onClick={() => remove(field.name)}>
                        Remove
                      </Button>
                    </Col>
                  </Row>
                ))}
                <Button type="dashed" block icon={<PlusOutlined />} onClick={() => add(emptyPlant())}>
                  Add Plant Section
                </Button>
              </>
            )}
          </Form.List>

          <Divider orientation="left">Recipients (To / CC / BCC sequence)</Divider>
          <Form.List name="recipients">
            {(fields, { add, remove }) => (
              <>
                {fields.map((field) => (
                  <Row key={field.key} gutter={8} align="middle" style={{ marginBottom: 8 }}>
                    <Col xs={24} md={8}>
                      <Form.Item
                        {...field}
                        name={[field.name, "email"]}
                        rules={[
                          { required: true, message: "Email" },
                          { type: "email", message: "Valid email" },
                        ]}
                        style={{ marginBottom: 0 }}
                      >
                        <Input placeholder="email@company.com" />
                      </Form.Item>
                    </Col>
                    <Col xs={12} md={5}>
                      <Form.Item {...field} name={[field.name, "name"]} style={{ marginBottom: 0 }}>
                        <Input placeholder="Name (optional)" />
                      </Form.Item>
                    </Col>
                    <Col xs={12} md={4}>
                      <Form.Item {...field} name={[field.name, "type"]} style={{ marginBottom: 0 }}>
                        <Select
                          options={[
                            { value: "to", label: "To" },
                            { value: "cc", label: "CC" },
                            { value: "bcc", label: "BCC" },
                          ]}
                        />
                      </Form.Item>
                    </Col>
                    <Col xs={12} md={3}>
                      <Form.Item
                        {...field}
                        name={[field.name, "sortOrder"]}
                        style={{ marginBottom: 0 }}
                      >
                        <InputNumber placeholder="Order" style={{ width: "100%" }} />
                      </Form.Item>
                    </Col>
                    <Col xs={12} md={4}>
                      <Button danger block onClick={() => remove(field.name)}>
                        Remove
                      </Button>
                    </Col>
                  </Row>
                ))}
                <Button
                  type="dashed"
                  block
                  icon={<PlusOutlined />}
                  onClick={() => add(emptyRecipient())}
                >
                  Add Recipient
                </Button>
              </>
            )}
          </Form.List>
        </Form>
      </Modal>

      <Modal
        title={previewSubject || "Preview"}
        open={previewOpen}
        onCancel={() => setPreviewOpen(false)}
        footer={null}
        width={880}
      >
        <div
          style={{
            border: "1px solid #e2e8f0",
            borderRadius: 8,
            padding: 16,
            background: "#fff",
            maxHeight: "70vh",
            overflow: "auto",
          }}
          dangerouslySetInnerHTML={{ __html: previewHtml }}
        />
      </Modal>
    </div>
  );
}
