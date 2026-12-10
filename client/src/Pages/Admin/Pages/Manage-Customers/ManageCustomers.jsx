import { useEffect, useState, useCallback } from "react";
import { Card, Input, Button, Select, Table, Space, Typography, Tag, Popconfirm, message, Row, Col } from "antd";
import { PlusOutlined, DeleteOutlined, ReloadOutlined } from "@ant-design/icons";
import api from "../../../../../services/API/Api/api";

const { Title, Text } = Typography;

export default function ManageCustomers() {
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(false);
  const [name, setName] = useState("");
  const [type, setType] = useState("customer");
  const [adding, setAdding] = useState(false);
  const [search, setSearch] = useState("");

  const fetchCustomers = useCallback(async () => {
    setLoading(true);
    try {
      const { data } = await api.get("/customers");
      setItems(data?.customers || []);
    } catch (err) {
      message.error(err?.response?.data?.message || "Failed to load customers");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchCustomers();
  }, [fetchCustomers]);

  const handleAdd = async () => {
    const trimmed = name.trim();
    if (!trimmed) {
      message.warning("Pehle customer/supplier ka naam likho");
      return;
    }
    setAdding(true);
    try {
      await api.post("/customers", { name: trimmed, type });
      message.success(`"${trimmed}" dropdown mein add ho gaya`);
      setName("");
      fetchCustomers();
    } catch (err) {
      message.error(err?.response?.data?.message || "Add failed");
    } finally {
      setAdding(false);
    }
  };

  const handleDelete = async (id) => {
    try {
      await api.delete(`/customers/${id}`);
      message.success("Removed from dropdown");
      fetchCustomers();
    } catch (err) {
      message.error(err?.response?.data?.message || "Delete failed");
    }
  };

  const filtered = items.filter((item) =>
    item.name.toLowerCase().includes(search.trim().toLowerCase())
  );

  const columns = [
    {
      title: "Name",
      dataIndex: "name",
      key: "name",
      render: (val) => <Text strong>{val}</Text>,
    },
    {
      title: "Type",
      dataIndex: "type",
      key: "type",
      width: 140,
      render: (val) => (
        <Tag color={val === "supplier" ? "blue" : "green"}>
          {val === "supplier" ? "Supplier" : "Customer"}
        </Tag>
      ),
    },
    {
      title: "Action",
      key: "action",
      width: 100,
      render: (_, record) => (
        <Popconfirm
          title={`Remove "${record.name}"?`}
          onConfirm={() => handleDelete(record._id)}
          okText="Remove"
          okButtonProps={{ danger: true }}
        >
          <Button size="small" danger icon={<DeleteOutlined />} />
        </Popconfirm>
      ),
    },
  ];

  return (
    <div style={{ padding: "8px 0" }}>
      <Card style={{ marginBottom: 16 }}>
        <Row justify="space-between" align="middle" style={{ marginBottom: 14 }}>
          <Col>
            <Title level={4} style={{ margin: 0 }}>
              Manage Customers &amp; Suppliers (Dropdown)
            </Title>
            <Text type="secondary">
              Yahan jo bhi Customer / Supplier add karoge, wo External trip, Load Material aur Change Route dropdown mein turant dikh jayega.
            </Text>
          </Col>
          <Col>
            <Button icon={<ReloadOutlined />} onClick={fetchCustomers} loading={loading}>
              Refresh
            </Button>
          </Col>
        </Row>

        <Row gutter={[10, 10]} align="middle">
          <Col xs={24} sm={12} md={10}>
            <Input
              placeholder="New Customer / Supplier name..."
              value={name}
              onChange={(e) => setName(e.target.value)}
              onPressEnter={handleAdd}
              allowClear
            />
          </Col>
          <Col xs={12} sm={6} md={5}>
            <Select
              value={type}
              onChange={setType}
              style={{ width: "100%" }}
              options={[
                { value: "customer", label: "Customer" },
                { value: "supplier", label: "Supplier" },
              ]}
            />
          </Col>
          <Col xs={12} sm={6} md={4}>
            <Button
              type="primary"
              icon={<PlusOutlined />}
              onClick={handleAdd}
              loading={adding}
              block
            >
              Add to Dropdown
            </Button>
          </Col>
          <Col xs={24} md={5}>
            <Input
              placeholder="Search added list..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              allowClear
            />
          </Col>
        </Row>
      </Card>

      <Card>
        <Table
          rowKey="_id"
          columns={columns}
          dataSource={filtered}
          loading={loading}
          pagination={{ pageSize: 20 }}
          locale={{ emptyText: "Abhi koi custom customer add nahi hua hai" }}
        />
      </Card>
    </div>
  );
}
