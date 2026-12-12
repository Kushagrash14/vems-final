import { useState, useEffect, useMemo } from "react";
import { Card, Table, Button, Modal, Form, Input, Tag, Space, Popconfirm, message, Typography } from "antd";
import { PlusOutlined, DeleteOutlined, EnvironmentOutlined } from "@ant-design/icons";
import api from "../../../../../services/API/Api/api";

const { Title, Text } = Typography;

export const DEFAULT_LOCATIONS = ["SUPA", "BHIWADI", "KAROLI"];
export const CUSTOM_LOCATIONS_KEY = "vems_custom_locations";

export const getStoredCustomLocations = () => {
  try {
    const raw = localStorage.getItem(CUSTOM_LOCATIONS_KEY);
    const parsed = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
};

export default function ManageLocations() {
  const [factories, setFactories] = useState([]);
  const [loading, setLoading] = useState(false);
  const [customLocations, setCustomLocations] = useState(getStoredCustomLocations);
  const [modalOpen, setModalOpen] = useState(false);
  const [form] = Form.useForm();

  const fetchFactories = async () => {
    setLoading(true);
    try {
      const { data } = await api.get("/factories");
      const list = data?.factories || data?.data || (Array.isArray(data) ? data : []);
      setFactories(list);
    } catch {
      message.error("Failed to fetch factories");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchFactories();
  }, []);

  const locationRows = useMemo(() => {
    const map = new Map();

    const ensure = (loc, isDefault = false) => {
      const upper = String(loc || "").trim().toUpperCase();
      if (!upper) return;
      if (!map.has(upper)) {
        map.set(upper, {
          location: upper,
          factories: [],
          isDefault,
        });
      }
    };

    DEFAULT_LOCATIONS.forEach((l) => ensure(l, true));
    customLocations.forEach((l) => ensure(l, false));
    factories.forEach((f) => {
      const upper = String(f?.location || "").trim().toUpperCase();
      if (!upper) return;
      ensure(upper, DEFAULT_LOCATIONS.includes(upper));
      map.get(upper).factories.push(f.name);
    });

    return Array.from(map.values());
  }, [factories, customLocations]);

  const handleAddLocation = async () => {
    try {
      const { name } = await form.validateFields();
      const upper = name.trim().toUpperCase();
      if (!upper) return;

      const exists = locationRows.some((r) => r.location === upper);
      if (exists) {
        message.warning(`Location "${upper}" already exists`);
        return;
      }

      const updated = [...customLocations, upper];
      setCustomLocations(updated);
      localStorage.setItem(CUSTOM_LOCATIONS_KEY, JSON.stringify(updated));
      message.success(`Location "${upper}" added`);
      form.resetFields();
      setModalOpen(false);
    } catch {
      // validation error
    }
  };

  const handleDeleteLocation = (loc) => {
    const updated = customLocations.filter((l) => l.toUpperCase() !== loc.toUpperCase());
    setCustomLocations(updated);
    localStorage.setItem(CUSTOM_LOCATIONS_KEY, JSON.stringify(updated));
    message.success(`Location "${loc}" removed`);
  };

  const columns = [
    {
      title: "Location",
      dataIndex: "location",
      key: "location",
      render: (val) => (
        <Space>
          <EnvironmentOutlined style={{ color: "#0f766e" }} />
          <Text strong>{val}</Text>
        </Space>
      ),
    },
    {
      title: "Mapped Factories",
      dataIndex: "factories",
      key: "factories",
      render: (list) =>
        list.length ? (
          <Space wrap>
            {list.map((name) => (
              <Tag color="blue" key={name}>
                {name}
              </Tag>
            ))}
          </Space>
        ) : (
          <Text type="secondary">No factories mapped yet</Text>
        ),
    },
    {
      title: "Type",
      key: "type",
      width: 120,
      render: (_, r) =>
        r.isDefault ? <Tag color="green">Default</Tag> : <Tag color="purple">Custom</Tag>,
    },
    {
      title: "Action",
      key: "action",
      width: 100,
      render: (_, r) =>
        !r.isDefault && r.factories.length === 0 ? (
          <Popconfirm
            title={`Remove location "${r.location}"?`}
            onConfirm={() => handleDeleteLocation(r.location)}
            okText="Remove"
            okButtonProps={{ danger: true }}
          >
            <Button size="small" danger icon={<DeleteOutlined />} />
          </Popconfirm>
        ) : (
          <Text type="secondary">—</Text>
        ),
    },
  ];

  return (
    <div style={{ padding: "8px 0" }}>
      <Card
        title={
          <div>
            <Title level={4} style={{ margin: 0 }}>
              Manage Locations
            </Title>
            <Text type="secondary">
              Add new locations and view factories mapped to each location
            </Text>
          </div>
        }
        extra={
          <Button type="primary" icon={<PlusOutlined />} onClick={() => setModalOpen(true)}>
            Add Location
          </Button>
        }
      >
        <Table
          rowKey="location"
          columns={columns}
          dataSource={locationRows}
          loading={loading}
          pagination={false}
        />
      </Card>

      <Modal
        title="Add New Location"
        open={modalOpen}
        onCancel={() => setModalOpen(false)}
        onOk={handleAddLocation}
        okText="Add Location"
      >
        <Form form={form} layout="vertical">
          <Form.Item
            name="name"
            label="Location Name"
            rules={[{ required: true, message: "Please enter location name" }]}
          >
            <Input placeholder="e.g. NOIDA" />
          </Form.Item>
        </Form>
      </Modal>
    </div>
  );
}
