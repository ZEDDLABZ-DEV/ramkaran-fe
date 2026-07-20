/* eslint-disable @typescript-eslint/no-explicit-any */
import { useEffect, useState } from 'react';
import { ParentLayout } from '../../layout/ParentLayout';
import {
  Button,
  Table,
  Tabs,
  Tag,
  Modal,
  Form,
  Input,
  Select,
  Tooltip,
  InputNumber,
  Upload,
} from 'antd';
import { AdvancesSection } from '../../components/labour-components';
import {
  PlusOutlined,
  EditOutlined,
  DeleteOutlined,
  UploadOutlined,
} from '@ant-design/icons';
import { useNavigate } from 'react-router-dom';
import { Request } from '../../utils/Request';
import { toast } from 'react-hot-toast';

const normFile = (e: any) => {
  if (Array.isArray(e)) return e;
  return e?.fileList;
};

/** Matches backend labour document upload (PDF + images) */
const LABOUR_DOC_ACCEPT =
  'image/*,.pdf,application/pdf,.jpg,.jpeg,.png,.gif,.webp,.bmp,.tif,.tiff,.heic,.heif,.avif';

function appendLabourDocFiles(fd: FormData, values: any) {
  const fields: [string, string][] = [
    ['aadhaarFront', 'aadhaarFront'],
    ['aadhaarBack', 'aadhaarBack'],
    ['panFront', 'panFront'],
  ];
  for (const [formKey, apiName] of fields) {
    const list = values[formKey];
    const file = list?.[0]?.originFileObj ?? list?.[0];
    if (file instanceof File) {
      fd.append(apiName, file);
    }
  }
}

function buildLabourFormData(values: any, isEdit: boolean) {
  const fd = new FormData();
  const textKeys = [
    'name',
    'address',
    'phone',
    'email',
    'aadhaarNumber',
    'panNumber',
    'experience',
    'gender',
  ] as const;
  for (const k of textKeys) {
    const v = values[k];
    if (v !== undefined && v !== null && v !== '') {
      fd.append(k, String(v));
    }
  }
  if (values.age !== undefined && values.age !== null) {
    fd.append('age', String(values.age));
  }
  for (const k of [
    'rateDayShift',
    'rateEveningShift',
    'rateNightShift',
    'rateLateNightShift',
  ] as const) {
    const v = values[k];
    fd.append(k, v !== undefined && v !== null && v !== '' ? String(v) : '0');
  }
  const status =
    values.status === 'active' || values.status === 'ACTIVE'
      ? 'ACTIVE'
      : values.status === 'inactive' || values.status === 'INACTIVE'
        ? 'INACTIVE'
        : 'ACTIVE';
  fd.append('status', status);
  fd.append('skills', JSON.stringify(values.skills || []));
  if (isEdit && values.verificationStatus) {
    fd.append('verificationStatus', String(values.verificationStatus));
  }
  appendLabourDocFiles(fd, values);
  return fd;
}

const Labour = () => {
  const [labours, setLabours] = useState<any[]>([]);
  const [loading, setLoading] = useState(false);
  const [isModalVisible, setIsModalVisible] = useState(false);
  const [editingLabour, setEditingLabour] = useState<any>(null);
  const [form] = Form.useForm();
  const navigate = useNavigate();

  const getLabours = async () => {
    setLoading(true);
    try {
      const response = await Request.get('/v1/api/users/list/labours');
      setLabours(response.data);
      setLoading(false);
    } catch (error) {
      console.log(error);
      setLoading(false);
      toast.error('Failed to get labours');
    }
  };

  const handleCreateOrUpdate = async (values: any) => {
    try {
      const fd = buildLabourFormData(values, !!editingLabour);
      if (editingLabour) {
        await Request.put(`/v1/api/users/labour/${editingLabour.id}`, fd);
        toast.success('Labour updated successfully');
      } else {
        await Request.post('/v1/api/users/labour', fd);
        toast.success('Labour created successfully');
      }
      setIsModalVisible(false);
      form.resetFields();
      setEditingLabour(null);
      getLabours();
    } catch (error) {
      console.log(error);
      toast.error(
        editingLabour ? 'Failed to update labour' : 'Failed to create labour'
      );
    }
  };

  const handleDelete = async (id: string) => {
    try {
      await Request.delete(`/v1/api/workers/${id}`);
      toast.success('Labour deleted successfully');
      getLabours();
    } catch (error) {
      console.log(error);
      toast.error('Failed to delete labour');
    }
  };

  const columns = [
    {
      title: 'Name',
      dataIndex: 'name',
      key: 'name',
      render: (name: string, record: any) => (
        <span
          className="cursor-pointer font-medium text-blue-600 hover:underline"
          onClick={() => navigate(`/labour/${record.id}`)}
        >
          {name}
        </span>
      ),
    },
    {
      title: 'Email',
      dataIndex: 'email',
      key: 'email',
    },
    {
      title: 'Phone',
      dataIndex: 'phone',
      key: 'phone',
    },
    {
      title: 'Age',
      dataIndex: 'age',
      key: 'age',
      width: 72,
      render: (a: number | null) => (a != null ? a : '—'),
    },
    {
      title: 'Verification',
      dataIndex: 'verificationStatus',
      key: 'verificationStatus',
      width: 120,
      render: (v: string) =>
        v ? <Tag color={v === 'APPROVED' ? 'green' : v === 'PENDING' ? 'gold' : 'red'}>{v}</Tag> : '—',
    },
    {
      title: 'Skills',
      dataIndex: 'skills',
      width: 280,
      key: 'skills',
      render: (skills: string[]) => (
        <div className="flex flex-wrap gap-1">
          {skills?.map((skill: string, index: number) => (
            <Tag key={index} color="blue">
              {skill}
            </Tag>
          ))}
        </div>
      ),
    },
    {
      title: 'Experience',
      dataIndex: 'experience',
      key: 'experience',
      render: (experience: any) => experience ? `${experience} years` : '-',
    },
    {
      title: 'Status',
      key: 'status',
      render: (record: any) => (
        <Tag
          color={
            record.status === 'ACTIVE' || record.status === 'active'
              ? 'green'
              : 'red'
          }
        >
          {String(record.status || '').toUpperCase()}
        </Tag>
      ),
    },
    {
      title: 'Actions',
      key: 'actions',
      width: 120,
      render: (record: any) => (
        <div className="flex">
          <Button
            type="link"
            onClick={() => {
              setEditingLabour(record);
              form.setFieldsValue({
                ...record,
                status:
                  record.status === 'ACTIVE'
                    ? 'active'
                    : record.status === 'INACTIVE'
                      ? 'inactive'
                      : 'active',
              });
              setIsModalVisible(true);
            }}
          >
            <Tooltip title="Edit Labour">
              <EditOutlined className="text-lg" />
            </Tooltip>
          </Button>
          <Button type="link" danger onClick={() => handleDelete(record.id)}>
            <Tooltip title="Delete Labour">
              <DeleteOutlined className="text-lg" />
            </Tooltip>
          </Button>
        </div>
      ),
    },
  ];

  useEffect(() => {
    getLabours();
  }, []);

  const labourListTab = (
    <>
      <div className="flex justify-end mb-4">
        <Button
          type="primary"
          className="bg-[#4B5563]! hover:bg-gray-400!"
          onClick={() => {
            setEditingLabour(null);
            form.resetFields();
            setIsModalVisible(true);
          }}
        >
          <PlusOutlined />
          Add Labour
        </Button>
      </div>
      <Table
        loading={loading}
        dataSource={labours}
        columns={columns}
        pagination={false}
        rowKey="id"
      />
    </>
  );

  return (
    <ParentLayout title="Labour">
      <Tabs
        defaultActiveKey="labours"
        items={[
          { key: 'labours', label: 'Labours', children: labourListTab },
          { key: 'advances', label: 'Advances', children: <AdvancesSection /> },
        ]}
      />

      <Modal
        title={editingLabour ? 'Edit Labour' : 'Add Labour'}
        open={isModalVisible}
        onCancel={() => {
          setIsModalVisible(false);
          form.resetFields();
          setEditingLabour(null);
        }}
        footer={null}
        width={720}

        styles={{
          body: {
            maxHeight: '70vh',
            overflowY: 'auto',
            padding: '24px 28px 16px',
          }
        }}
        style={{ top: 40 }}
      >
        <Form form={form} layout="vertical" onFinish={handleCreateOrUpdate}>
          <p className="mb-3 text-xs font-semibold uppercase tracking-wide text-gray-500">
            Basic details
          </p>
          <Form.Item
            label="Full name"
            name="name"
            rules={[{ required: true, message: 'Please enter full name' }]}
          >
            <Input placeholder="Enter full name" />
          </Form.Item>

          <Form.Item
            label="Address"
            name="address"
            rules={[{ required: true, message: 'Please enter address' }]}
          >
            <Input.TextArea rows={2} placeholder="Enter complete address" />
          </Form.Item>

          <div className="grid grid-cols-2 gap-4">
            <Form.Item
              label="Age"
              name="age"
              rules={[
                { required: true, message: 'Please enter age' },
                {
                  type: 'number',
                  min: 18,
                  message: 'Labour must be 18 years or above',
                },
              ]}
            >
              <InputNumber
                className="w-full"
                min={18}
                placeholder="e.g. 25"
              />
            </Form.Item>

            <Form.Item
              label="Gender"
              name="gender"
              rules={[{ required: true, message: 'Please select gender' }]}
            >
              <Select placeholder="Select gender">
                <Select.Option value="Male">Male</Select.Option>
                <Select.Option value="Female">Female</Select.Option>
                <Select.Option value="Other">Other</Select.Option>
              </Select>
            </Form.Item>
          </div>

          <Form.Item label="Contact number (optional)" name="phone">
            <Input placeholder="e.g. 9876543210" />
          </Form.Item>

          <Form.Item
            label="Email (optional)"
            name="email"
            rules={[{ type: 'email', message: 'Please enter a valid email' }]}
          >
            <Input placeholder="Enter email" />
          </Form.Item>

          <p className="mb-3 mt-6 text-xs font-semibold uppercase tracking-wide text-gray-500">
            Documents (upload — PDF or image)
          </p>
          <Form.Item label="Aadhaar number" name="aadhaarNumber">
            <Input placeholder="Aadhaar number" />
          </Form.Item>
          <Form.Item
            label="Aadhaar — front"
            name="aadhaarFront"
            valuePropName="fileList"
            getValueFromEvent={normFile}
          >
            <Upload beforeUpload={() => false} maxCount={1} accept={LABOUR_DOC_ACCEPT}>
              <Button icon={<UploadOutlined />}>Upload front</Button>
            </Upload>
          </Form.Item>
          {editingLabour?.aadhaarFrontUrl && (
            <p className="-mt-2 mb-3 text-xs text-gray-500">
              Current:{' '}
              <a
                href={editingLabour.aadhaarFrontUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="text-blue-600"
              >
                open
              </a>
            </p>
          )}
          <Form.Item
            label="Aadhaar — back"
            name="aadhaarBack"
            valuePropName="fileList"
            getValueFromEvent={normFile}
          >
            <Upload beforeUpload={() => false} maxCount={1} accept={LABOUR_DOC_ACCEPT}>
              <Button icon={<UploadOutlined />}>Upload back</Button>
            </Upload>
          </Form.Item>
          {editingLabour?.aadhaarBackUrl && (
            <p className="-mt-2 mb-3 text-xs text-gray-500">
              Current:{' '}
              <a
                href={editingLabour.aadhaarBackUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="text-blue-600"
              >
                open
              </a>
            </p>
          )}
          <Form.Item label="PAN number" name="panNumber">
            <Input placeholder="PAN number" />
          </Form.Item>
          <Form.Item
            label="PAN card (image/PDF)"
            name="panFront"
            valuePropName="fileList"
            getValueFromEvent={normFile}
          >
            <Upload beforeUpload={() => false} maxCount={1} accept={LABOUR_DOC_ACCEPT}>
              <Button icon={<UploadOutlined />}>Upload PAN</Button>
            </Upload>
          </Form.Item>
          {editingLabour?.panFrontUrl && (
            <p className="-mt-2 mb-3 text-xs text-gray-500">
              Current:{' '}
              <a
                href={editingLabour.panFrontUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="text-blue-600"
              >
                open
              </a>
            </p>
          )}
          {editingLabour?.panBackUrl && (
            <p className="-mt-2 mb-3 text-xs text-gray-500">
              PAN back (optional, API only):{' '}
              <a
                href={editingLabour.panBackUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="text-blue-600"
              >
                open
              </a>
            </p>
          )}

          <p className="mb-3 mt-6 text-xs font-semibold uppercase tracking-wide text-gray-500">
            Shift rates (₹)
          </p>
          <div className="grid grid-cols-2 gap-4">
            <Form.Item label="Day (9am–5pm)" name="rateDayShift">
              <InputNumber className="w-full" min={0} placeholder="0" />
            </Form.Item>
            <Form.Item label="Evening (5pm–11pm)" name="rateEveningShift">
              <InputNumber className="w-full" min={0} placeholder="0" />
            </Form.Item>
            <Form.Item label="Night (11pm–1am)" name="rateNightShift">
              <InputNumber className="w-full" min={0} placeholder="0" />
            </Form.Item>
            <Form.Item label="Late night (1am–5am)" name="rateLateNightShift">
              <InputNumber className="w-full" min={0} placeholder="0" />
            </Form.Item>
          </div>

          <Form.Item label="Skills" name="skills">
            <Select
              mode="tags"
              placeholder="Enter or select skills (optional)"
              tokenSeparators={[',']}
            />
          </Form.Item>

          <Form.Item label="Experience" name="experience">
            <Input placeholder="e.g. 3 years" />
          </Form.Item>

          <Form.Item
            label="Status"
            name="status"
            initialValue="active"
            rules={[{ required: true, message: 'Please select status' }]}
          >
            <Select placeholder="Select status">
              <Select.Option value="active">Active</Select.Option>
              <Select.Option value="inactive">Inactive</Select.Option>
            </Select>
          </Form.Item>

          {editingLabour && (
            <Form.Item label="Verification" name="verificationStatus">
              <Select placeholder="Verification status">
                <Select.Option value="PENDING">Pending</Select.Option>
                <Select.Option value="APPROVED">Approved</Select.Option>
                <Select.Option value="REJECTED">Rejected</Select.Option>
              </Select>
            </Form.Item>
          )}

          <Form.Item>
            <div className="flex justify-end gap-2">
              <Button
                onClick={() => {
                  setIsModalVisible(false);
                  form.resetFields();
                  setEditingLabour(null);
                }}
              >
                Cancel
              </Button>
              <Button type="primary" htmlType="submit">
                {editingLabour ? 'Update' : 'Create'}
              </Button>
            </div>
          </Form.Item>
        </Form>
      </Modal>
    </ParentLayout>
  );
};

export { Labour };
