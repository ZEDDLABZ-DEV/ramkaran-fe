/* eslint-disable react-hooks/exhaustive-deps */
import { useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { Button, Skeleton, Tag } from 'antd';
import { ParentLayout } from '../../layout/ParentLayout';
import { ErrorState } from '../../components/books-components';
import { labourRepository } from './labourRepository';
import type { Labour } from './types';
import {
  FiArrowLeft,
  FiFileText,
  FiMail,
  FiMapPin,
  FiPhone,
  FiUser,
} from 'react-icons/fi';

const VERIFICATION_COLORS: Record<string, string> = {
  APPROVED: 'green',
  PENDING: 'gold',
  REJECTED: 'red',
};

const InfoRow = ({ label, value }: { label: string; value?: React.ReactNode }) => (
  <div className="flex flex-col gap-0.5">
    <span className="text-xs font-medium uppercase tracking-wide text-gray-400">{label}</span>
    <span className="text-sm text-gray-900">{value ?? '—'}</span>
  </div>
);

const DocumentLink = ({ label, url }: { label: string; url?: string }) =>
  url ? (
    <a
      href={url}
      target="_blank"
      rel="noopener noreferrer"
      className="inline-flex items-center gap-2 rounded-lg border border-gray-200 px-3 py-2 text-sm text-blue-600 transition-colors hover:bg-blue-50"
    >
      <FiFileText size={14} />
      {label}
    </a>
  ) : null;

const formatRate = (rate?: number) =>
  rate != null && rate !== 0 ? `₹${rate}` : '—';

const LabourDetail = () => {
  const { labourId = '' } = useParams();
  const navigate = useNavigate();

  const [labour, setLabour] = useState<Labour | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);

  const fetchLabour = async () => {
    setLoading(true);
    setError(false);
    try {
      setLabour(await labourRepository.getById(labourId));
    } catch (err) {
      console.error(err);
      setError(true);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (!labourId) return;
    fetchLabour();
  }, [labourId]);

  const hasDocuments =
    labour?.aadhaarFrontUrl ||
    labour?.aadhaarBackUrl ||
    labour?.panFrontUrl ||
    labour?.panBackUrl;

  return (
    <ParentLayout title="Labour">
      <div className="mb-5 flex items-center gap-3">
        <button
          onClick={() => navigate('/labour')}
          className="flex h-9 w-9 items-center justify-center rounded-lg border border-gray-200 text-gray-500 transition-colors hover:bg-gray-50 hover:text-gray-700"
        >
          <FiArrowLeft size={16} />
        </button>
        <div>
          <h1 className="m-0 text-lg font-semibold text-gray-900">
            {labour?.name || 'Labour Details'}
          </h1>
          <p className="m-0 text-xs text-gray-500">Labour profile and documents</p>
        </div>
      </div>

      {loading ? (
        <div className="rounded-xl border border-gray-200 bg-white p-6 shadow-sm">
          <Skeleton active paragraph={{ rows: 6 }} />
        </div>
      ) : error ? (
        <ErrorState message="Failed to load labour details" onRetry={fetchLabour} />
      ) : !labour ? (
        <div className="flex flex-col items-center justify-center rounded-xl border border-gray-200 bg-white py-16 text-center">
          <h3 className="text-lg font-semibold text-gray-900">Labour not found</h3>
          <p className="mt-1 text-sm text-gray-500">
            The labour you're looking for doesn't exist or you don't have access.
          </p>
          <Button className="mt-4" onClick={() => navigate('/labour')}>
            Back to Labour
          </Button>
        </div>
      ) : (
        <div className="flex flex-col gap-6">
          {/* Summary */}
          <div className="rounded-xl border border-gray-200 bg-white p-6 shadow-sm">
            <div className="flex flex-wrap items-center gap-2">
              <Tag
                color={
                  String(labour.status || '').toUpperCase() === 'ACTIVE' ? 'green' : 'red'
                }
              >
                {String(labour.status || 'UNKNOWN').toUpperCase()}
              </Tag>
              {labour.verificationStatus && (
                <Tag color={VERIFICATION_COLORS[labour.verificationStatus] || 'default'}>
                  Verification: {labour.verificationStatus}
                </Tag>
              )}
            </div>

            <div className="mt-5 grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
              <InfoRow
                label="Full Name"
                value={
                  <span className="inline-flex items-center gap-1.5">
                    <FiUser size={14} className="text-gray-400" />
                    {labour.name}
                  </span>
                }
              />
              <InfoRow
                label="Phone"
                value={
                  labour.phone ? (
                    <span className="inline-flex items-center gap-1.5">
                      <FiPhone size={14} className="text-gray-400" />
                      {labour.phone}
                    </span>
                  ) : undefined
                }
              />
              <InfoRow
                label="Email"
                value={
                  labour.email ? (
                    <span className="inline-flex items-center gap-1.5">
                      <FiMail size={14} className="text-gray-400" />
                      {labour.email}
                    </span>
                  ) : undefined
                }
              />
              <InfoRow label="Age" value={labour.age != null ? labour.age : undefined} />
              <InfoRow label="Gender" value={labour.gender} />
              <InfoRow
                label="Experience"
                value={labour.experience ? `${labour.experience} years` : undefined}
              />
              <InfoRow
                label="Address"
                value={
                  labour.address ? (
                    <span className="inline-flex items-center gap-1.5">
                      <FiMapPin size={14} className="text-gray-400" />
                      {labour.address}
                    </span>
                  ) : undefined
                }
              />
            </div>

            {labour.skills && labour.skills.length > 0 && (
              <div className="mt-5">
                <span className="text-xs font-medium uppercase tracking-wide text-gray-400">
                  Skills
                </span>
                <div className="mt-1.5 flex flex-wrap gap-1">
                  {labour.skills.map((skill, index) => (
                    <Tag key={index} color="blue">
                      {skill}
                    </Tag>
                  ))}
                </div>
              </div>
            )}
          </div>

          {/* Shift Rates */}
          <div className="rounded-xl border border-gray-200 bg-white p-6 shadow-sm">
            <h2 className="m-0 mb-4 text-sm font-semibold uppercase tracking-wide text-gray-500">
              Shift Rates
            </h2>
            <div className="grid grid-cols-2 gap-5 lg:grid-cols-4">
              <InfoRow label="Day (9am–5pm)" value={formatRate(labour.rateDayShift)} />
              <InfoRow label="Evening (5pm–11pm)" value={formatRate(labour.rateEveningShift)} />
              <InfoRow label="Night (11pm–1am)" value={formatRate(labour.rateNightShift)} />
              <InfoRow
                label="Late Night (1am–5am)"
                value={formatRate(labour.rateLateNightShift)}
              />
            </div>
          </div>

          {/* Documents */}
          <div className="rounded-xl border border-gray-200 bg-white p-6 shadow-sm">
            <h2 className="m-0 mb-4 text-sm font-semibold uppercase tracking-wide text-gray-500">
              Documents
            </h2>
            <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
              <InfoRow label="Aadhaar Number" value={labour.aadhaarNumber} />
              <InfoRow label="PAN Number" value={labour.panNumber} />
            </div>
            {hasDocuments ? (
              <div className="mt-4 flex flex-wrap gap-2">
                <DocumentLink label="Aadhaar — Front" url={labour.aadhaarFrontUrl} />
                <DocumentLink label="Aadhaar — Back" url={labour.aadhaarBackUrl} />
                <DocumentLink label="PAN — Front" url={labour.panFrontUrl} />
                <DocumentLink label="PAN — Back" url={labour.panBackUrl} />
              </div>
            ) : (
              <p className="mt-4 mb-0 text-sm text-gray-400">No documents uploaded.</p>
            )}
          </div>
        </div>
      )}
    </ParentLayout>
  );
};

export { LabourDetail };
