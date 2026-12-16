import React, { useState, useEffect, useCallback } from 'react';
import axios from 'axios';
import { useAuth } from '../context/AuthContext';

interface OrgProfileForm {
  organization_name: string;
  legal_name: string;
  organization_type: string;
  cin: string;
  gstin: string;
  pan: string;
  incorporation_date: string;
  website: string;
  official_email: string;
  official_phone: string;
  address_line_1: string;
  address_line_2: string;
  country: string;
  state: string;
  city: string;
  district: string;
  postal_code: string;
  registered_office_address: string;
  corporate_office_address: string;
  contact_name: string;
  contact_designation: string;
  contact_email: string;
  contact_mobile: string;
  contact_alt_phone: string;
  logo_url: string;
  favicon_url: string;
  primary_color: string;
  secondary_color: string;
  industry: string;
  employee_count: string;
  fiscal_year_start: string;
  default_currency: string;
  timezone: string;
  description: string;
  status: string;
  is_setup_complete?: boolean;
}

const DEFAULT_FORM: OrgProfileForm = {
  organization_name: '',
  legal_name: '',
  organization_type: 'Private Limited',
  cin: '',
  gstin: '',
  pan: '',
  incorporation_date: '',
  website: '',
  official_email: '',
  official_phone: '',
  address_line_1: '',
  address_line_2: '',
  country: 'India',
  state: '',
  city: '',
  district: '',
  postal_code: '',
  registered_office_address: '',
  corporate_office_address: '',
  contact_name: '',
  contact_designation: '',
  contact_email: '',
  contact_mobile: '',
  contact_alt_phone: '',
  logo_url: '',
  favicon_url: '',
  primary_color: '#2563eb',
  secondary_color: '#0f172a',
  industry: '',
  employee_count: '',
  fiscal_year_start: 'April',
  default_currency: 'INR',
  timezone: 'Asia/Kolkata',
  description: '',
  status: 'Active',
};

export const OrganizationSetupView: React.FC = () => {
  const { user } = useAuth();
  const isAdmin = user?.role === 'DIRECTOR' || user?.role === 'SUPER_ADMIN';

  const [form, setForm] = useState<OrgProfileForm>(DEFAULT_FORM);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState<'logo' | 'favicon' | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  const loadProfile = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await axios.get('/api/v1/organization/profile');
      if (res.data && res.data.organization_name !== undefined) {
        setForm({
          ...DEFAULT_FORM,
          ...res.data,
          employee_count: res.data.employee_count != null ? String(res.data.employee_count) : '',
        });
      }
    } catch (err: any) {
      setError(err?.response?.data?.detail || 'Failed to load organization profile.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadProfile();
  }, [loadProfile]);

  const handleUpload = async (field: 'logo_url' | 'favicon_url', file: File) => {
    setUploading(field === 'logo_url' ? 'logo' : 'favicon');
    setError(null);
    try {
      const fd = new FormData();
      fd.append('file', file);
      const res = await axios.post('/api/v1/organization/profile/upload-branding', fd, {
        headers: { 'Content-Type': 'multipart/form-data' },
      });
      setForm((prev) => ({ ...prev, [field]: res.data.url }));
      setSuccess('Branding asset uploaded.');
    } catch (err: any) {
      setError(err?.response?.data?.detail || 'Failed to upload branding asset.');
    } finally {
      setUploading(null);
    }
  };

  const handleSave = async (asDraft: boolean) => {
    setSaving(true);
    setError(null);
    setSuccess(null);
    try {
      const res = await axios.put('/api/v1/organization/profile', {
        ...form,
        employee_count: form.employee_count ? Number(form.employee_count) : null,
        status: asDraft ? 'Draft' : 'Active',
      });
      setForm((prev) => ({ ...prev, status: asDraft ? 'Draft' : 'Active', is_setup_complete: res.data.is_setup_complete }));
      setSuccess(asDraft ? 'Organization setup saved as draft.' : 'Organization setup saved successfully.');
    } catch (err: any) {
      setError(err?.response?.data?.detail || 'Failed to save organization profile.');
    } finally {
      setSaving(false);
    }
  };

  const setField = (k: keyof OrgProfileForm, v: string) => setForm((prev) => ({ ...prev, [k]: v }));

  if (loading) {
    return <div className="p-8 text-center text-slate-500 text-sm">Loading organization setup...</div>;
  }

  return (
    <div className="w-full max-w-5xl mx-auto space-y-6">
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-3">
        <div>
          <h2 className="text-2xl font-bold text-slate-900">Organization Setup</h2>
          <p className="text-sm text-slate-500">
            Register and manage your organization&apos;s information in Asperion Enterprise OS.
          </p>
        </div>
        <span
          className={`px-3 py-1 rounded-full text-xs font-bold ${
            form.is_setup_complete ? 'bg-emerald-100 text-emerald-800' : 'bg-amber-100 text-amber-800'
          }`}
        >
          {form.is_setup_complete ? 'Setup Complete' : 'Setup Incomplete / Draft'}
        </span>
      </div>

      {!isAdmin && (
        <div className="bg-amber-50 border border-amber-200 text-amber-800 px-4 py-3 rounded-xl text-xs">
          You have read-only access. Only Organization Administrators (Director / Super Admin) can modify organization details.
        </div>
      )}
      {error && <div className="bg-rose-50 border border-rose-200 text-rose-800 px-4 py-3 rounded-xl text-xs">{error}</div>}
      {success && <div className="bg-emerald-50 border border-emerald-200 text-emerald-800 px-4 py-3 rounded-xl text-xs">{success}</div>}

      <form
        onSubmit={(e) => {
          e.preventDefault();
          handleSave(false);
        }}
        className="space-y-6 text-xs"
      >
        {/* Section A */}
        <div className="bg-white p-5 rounded-xl border border-slate-200 shadow-sm space-y-4">
          <h3 className="font-bold text-slate-800 text-sm border-b pb-2">Section A — Basic Organization Details</h3>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="block font-bold text-slate-700 mb-1">Organization / Company Name *</label>
              <input required disabled={!isAdmin} value={form.organization_name} onChange={(e) => setField('organization_name', e.target.value)} className="w-full border rounded-lg px-3 py-2" />
            </div>
            <div>
              <label className="block font-bold text-slate-700 mb-1">Registered Legal Name</label>
              <input disabled={!isAdmin} value={form.legal_name} onChange={(e) => setField('legal_name', e.target.value)} className="w-full border rounded-lg px-3 py-2" />
            </div>
            <div>
              <label className="block font-bold text-slate-700 mb-1">Organization Type</label>
              <select disabled={!isAdmin} value={form.organization_type} onChange={(e) => setField('organization_type', e.target.value)} className="w-full border rounded-lg px-3 py-2 bg-white">
                <option value="Private Limited">Private Limited</option>
                <option value="Public Limited">Public Limited</option>
                <option value="LLP">LLP</option>
                <option value="Partnership">Partnership</option>
                <option value="Proprietorship">Proprietorship</option>
                <option value="Other">Other</option>
              </select>
            </div>
            <div>
              <label className="block font-bold text-slate-700 mb-1">CIN / Registration Number</label>
              <input disabled={!isAdmin} value={form.cin} onChange={(e) => setField('cin', e.target.value)} className="w-full border rounded-lg px-3 py-2 font-mono" />
            </div>
            <div>
              <label className="block font-bold text-slate-700 mb-1">GSTIN</label>
              <input disabled={!isAdmin} value={form.gstin} onChange={(e) => setField('gstin', e.target.value)} className="w-full border rounded-lg px-3 py-2 font-mono" />
            </div>
            <div>
              <label className="block font-bold text-slate-700 mb-1">PAN</label>
              <input disabled={!isAdmin} value={form.pan} onChange={(e) => setField('pan', e.target.value)} className="w-full border rounded-lg px-3 py-2 font-mono" />
            </div>
            <div>
              <label className="block font-bold text-slate-700 mb-1">Date of Incorporation</label>
              <input type="date" disabled={!isAdmin} value={form.incorporation_date} onChange={(e) => setField('incorporation_date', e.target.value)} className="w-full border rounded-lg px-3 py-2" />
            </div>
            <div>
              <label className="block font-bold text-slate-700 mb-1">Company Website</label>
              <input type="url" placeholder="https://" disabled={!isAdmin} value={form.website} onChange={(e) => setField('website', e.target.value)} className="w-full border rounded-lg px-3 py-2" />
            </div>
            <div>
              <label className="block font-bold text-slate-700 mb-1">Official Email</label>
              <input type="email" disabled={!isAdmin} value={form.official_email} onChange={(e) => setField('official_email', e.target.value)} className="w-full border rounded-lg px-3 py-2" />
            </div>
            <div>
              <label className="block font-bold text-slate-700 mb-1">Official Phone Number</label>
              <input type="tel" disabled={!isAdmin} value={form.official_phone} onChange={(e) => setField('official_phone', e.target.value)} className="w-full border rounded-lg px-3 py-2" />
            </div>
          </div>
        </div>

        {/* Section B */}
        <div className="bg-white p-5 rounded-xl border border-slate-200 shadow-sm space-y-4">
          <h3 className="font-bold text-slate-800 text-sm border-b pb-2">Section B — Address Details</h3>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="block font-bold text-slate-700 mb-1">Address Line 1 *</label>
              <input required disabled={!isAdmin} value={form.address_line_1} onChange={(e) => setField('address_line_1', e.target.value)} className="w-full border rounded-lg px-3 py-2" />
            </div>
            <div>
              <label className="block font-bold text-slate-700 mb-1">Address Line 2</label>
              <input disabled={!isAdmin} value={form.address_line_2} onChange={(e) => setField('address_line_2', e.target.value)} className="w-full border rounded-lg px-3 py-2" />
            </div>
            <div>
              <label className="block font-bold text-slate-700 mb-1">Country *</label>
              <input required disabled={!isAdmin} value={form.country} onChange={(e) => setField('country', e.target.value)} className="w-full border rounded-lg px-3 py-2" />
            </div>
            <div>
              <label className="block font-bold text-slate-700 mb-1">State *</label>
              <input required disabled={!isAdmin} value={form.state} onChange={(e) => setField('state', e.target.value)} className="w-full border rounded-lg px-3 py-2" />
            </div>
            <div>
              <label className="block font-bold text-slate-700 mb-1">City *</label>
              <input required disabled={!isAdmin} value={form.city} onChange={(e) => setField('city', e.target.value)} className="w-full border rounded-lg px-3 py-2" />
            </div>
            <div>
              <label className="block font-bold text-slate-700 mb-1">District</label>
              <input disabled={!isAdmin} value={form.district} onChange={(e) => setField('district', e.target.value)} className="w-full border rounded-lg px-3 py-2" />
            </div>
            <div>
              <label className="block font-bold text-slate-700 mb-1">PIN / Postal Code *</label>
              <input required disabled={!isAdmin} value={form.postal_code} onChange={(e) => setField('postal_code', e.target.value)} className="w-full border rounded-lg px-3 py-2 font-mono" />
            </div>
            <div className="md:col-span-2 grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className="block font-bold text-slate-700 mb-1">Registered Office Address</label>
                <textarea rows={2} disabled={!isAdmin} value={form.registered_office_address} onChange={(e) => setField('registered_office_address', e.target.value)} className="w-full border rounded-lg px-3 py-2" />
              </div>
              <div>
                <label className="block font-bold text-slate-700 mb-1">Corporate Office Address</label>
                <textarea rows={2} disabled={!isAdmin} value={form.corporate_office_address} onChange={(e) => setField('corporate_office_address', e.target.value)} className="w-full border rounded-lg px-3 py-2" />
              </div>
            </div>
          </div>
        </div>

        {/* Section C */}
        <div className="bg-white p-5 rounded-xl border border-slate-200 shadow-sm space-y-4">
          <h3 className="font-bold text-slate-800 text-sm border-b pb-2">Section C — Primary Contact Person</h3>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="block font-bold text-slate-700 mb-1">Contact Person Name *</label>
              <input required disabled={!isAdmin} value={form.contact_name} onChange={(e) => setField('contact_name', e.target.value)} className="w-full border rounded-lg px-3 py-2" />
            </div>
            <div>
              <label className="block font-bold text-slate-700 mb-1">Designation</label>
              <input disabled={!isAdmin} value={form.contact_designation} onChange={(e) => setField('contact_designation', e.target.value)} className="w-full border rounded-lg px-3 py-2" />
            </div>
            <div>
              <label className="block font-bold text-slate-700 mb-1">Email Address *</label>
              <input type="email" required disabled={!isAdmin} value={form.contact_email} onChange={(e) => setField('contact_email', e.target.value)} className="w-full border rounded-lg px-3 py-2" />
            </div>
            <div>
              <label className="block font-bold text-slate-700 mb-1">Mobile Number *</label>
              <input type="tel" required disabled={!isAdmin} value={form.contact_mobile} onChange={(e) => setField('contact_mobile', e.target.value)} className="w-full border rounded-lg px-3 py-2" />
            </div>
            <div>
              <label className="block font-bold text-slate-700 mb-1">Alternate Contact Number</label>
              <input type="tel" disabled={!isAdmin} value={form.contact_alt_phone} onChange={(e) => setField('contact_alt_phone', e.target.value)} className="w-full border rounded-lg px-3 py-2" />
            </div>
          </div>
        </div>

        {/* Section D */}
        <div className="bg-white p-5 rounded-xl border border-slate-200 shadow-sm space-y-4">
          <h3 className="font-bold text-slate-800 text-sm border-b pb-2">Section D — Company Branding</h3>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="block font-bold text-slate-700 mb-1">Company Logo Upload</label>
              <input
                type="file"
                accept="image/png,image/jpeg,image/webp,image/svg+xml"
                disabled={!isAdmin || uploading === 'logo'}
                onChange={(e) => e.target.files?.[0] && handleUpload('logo_url', e.target.files[0])}
                className="w-full border rounded-lg px-3 py-1.5"
              />
              {form.logo_url && <img src={form.logo_url} alt="Company Logo Preview" className="mt-2 h-14 object-contain border rounded p-1 bg-slate-50" />}
            </div>
            <div>
              <label className="block font-bold text-slate-700 mb-1">Company Favicon Upload</label>
              <input
                type="file"
                accept="image/png,image/x-icon,image/svg+xml"
                disabled={!isAdmin || uploading === 'favicon'}
                onChange={(e) => e.target.files?.[0] && handleUpload('favicon_url', e.target.files[0])}
                className="w-full border rounded-lg px-3 py-1.5"
              />
              {form.favicon_url && <img src={form.favicon_url} alt="Favicon Preview" className="mt-2 h-8 w-8 object-contain border rounded p-1 bg-slate-50" />}
            </div>
            <div>
              <label className="block font-bold text-slate-700 mb-1">Brand Primary Color</label>
              <input type="color" disabled={!isAdmin} value={form.primary_color} onChange={(e) => setField('primary_color', e.target.value)} className="h-9 w-20 border rounded cursor-pointer" />
            </div>
            <div>
              <label className="block font-bold text-slate-700 mb-1">Brand Secondary Color</label>
              <input type="color" disabled={!isAdmin} value={form.secondary_color} onChange={(e) => setField('secondary_color', e.target.value)} className="h-9 w-20 border rounded cursor-pointer" />
            </div>
          </div>
        </div>

        {/* Section E */}
        <div className="bg-white p-5 rounded-xl border border-slate-200 shadow-sm space-y-4">
          <h3 className="font-bold text-slate-800 text-sm border-b pb-2">Section E — Additional Details</h3>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div>
              <label className="block font-bold text-slate-700 mb-1">Industry</label>
              <input disabled={!isAdmin} value={form.industry} onChange={(e) => setField('industry', e.target.value)} className="w-full border rounded-lg px-3 py-2" />
            </div>
            <div>
              <label className="block font-bold text-slate-700 mb-1">Number of Employees</label>
              <input type="number" min={1} disabled={!isAdmin} value={form.employee_count} onChange={(e) => setField('employee_count', e.target.value)} className="w-full border rounded-lg px-3 py-2" />
            </div>
            <div>
              <label className="block font-bold text-slate-700 mb-1">Fiscal Year Start</label>
              <select disabled={!isAdmin} value={form.fiscal_year_start} onChange={(e) => setField('fiscal_year_start', e.target.value)} className="w-full border rounded-lg px-3 py-2 bg-white">
                <option value="April">April</option>
                <option value="January">January</option>
                <option value="July">July</option>
                <option value="October">October</option>
              </select>
            </div>
            <div>
              <label className="block font-bold text-slate-700 mb-1">Default Currency</label>
              <select disabled={!isAdmin} value={form.default_currency} onChange={(e) => setField('default_currency', e.target.value)} className="w-full border rounded-lg px-3 py-2 bg-white">
                <option value="INR">INR</option>
                <option value="USD">USD</option>
                <option value="EUR">EUR</option>
                <option value="GBP">GBP</option>
              </select>
            </div>
            <div>
              <label className="block font-bold text-slate-700 mb-1">Time Zone</label>
              <input disabled={!isAdmin} value={form.timezone} onChange={(e) => setField('timezone', e.target.value)} className="w-full border rounded-lg px-3 py-2" />
            </div>
          </div>
          <div>
            <label className="block font-bold text-slate-700 mb-1">Organization Description</label>
            <textarea rows={3} disabled={!isAdmin} value={form.description} onChange={(e) => setField('description', e.target.value)} className="w-full border rounded-lg px-3 py-2" />
          </div>
        </div>

        {isAdmin && (
          <div className="flex justify-end gap-3">
            <button type="button" disabled={saving} onClick={() => handleSave(true)} className="px-4 py-2 border border-slate-300 rounded-lg font-bold text-slate-700 hover:bg-slate-50">
              Save as Draft
            </button>
            <button type="submit" disabled={saving} className="px-5 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-lg font-bold">
              {saving ? 'Saving...' : 'Save Organization Setup'}
            </button>
          </div>
        )}
      </form>
    </div>
  );
};

export default OrganizationSetupView;
