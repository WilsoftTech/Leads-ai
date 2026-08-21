import React, { useState } from 'react';
import {
  X,
  Upload,
  Download,
  CheckCircle2,
  AlertTriangle,
  AlertCircle,
  FileSpreadsheet,
  Building2,
  Users,
  Target,
  ArrowRight,
  RefreshCw,
} from 'lucide-react';
import {
  Lead,
  Company,
  Contact,
  CsvImportRowData,
  CsvImportPreviewResponse,
  CsvImportCommitResponse,
} from '../../types';
import {
  parseCsvText,
  previewCsvImport,
  commitCsvImport,
} from '../../server/services/importExportService';

interface CsvImportModalProps {
  isOpen: boolean;
  onClose: () => void;
  onImportComplete?: () => void;
  onImportLeads?: (leads: Lead[]) => void;
}

export const CsvImportModal: React.FC<CsvImportModalProps> = ({
  isOpen,
  onClose,
  onImportComplete,
  onImportLeads,
}) => {
  const [step, setStep] = useState<'upload' | 'preview' | 'result'>('upload');
  const [fileName, setFileName] = useState<string | null>(null);
  const [csvRawText, setCsvRawText] = useState('');
  const [previewData, setPreviewData] = useState<CsvImportPreviewResponse | null>(null);
  const [rowStatusFilter, setRowStatusFilter] = useState<'ALL' | 'VALID' | 'DUPLICATE' | 'INVALID'>('ALL');
  const [skipDuplicates, setSkipDuplicates] = useState(true);
  const [isProcessing, setIsProcessing] = useState(false);
  const [commitResult, setCommitResult] = useState<CsvImportCommitResponse | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  if (!isOpen) return null;

  const handleDownloadTemplate = () => {
    const csvContent =
      'Company Name,Industry,District,Location,Phone,Contact Name,Job Title,Est Opportunity UGX,Advertising Objective,Advertising Trigger,Notes\n' +
      'Ankole Coffee Roasters Ltd,Agribusiness,Mbarara,High Street Mbarara,+256772123456,Robert Nuwagaba,Managing Director,6000000,Harvest season spot blitz on Boona FM,Coffee harvest season kickoff,Promote grain buying prices\n' +
      'Kigezi Queen Hotel,Hospitality,Kabale,Lake Bunyonyi,+256782998877,Allen Kemigisha,General Manager,3500000,Weekend getaway packages,Tourism peak season,Targeting domestic travelers from Mbarara and Kampala\n' +
      'Bushenyi Medical Centre,Healthcare,Bushenyi,Ishaka Town,+256701554433,Dr. Kiconco,Director,4000000,Specialist clinic open day,Hospital expansion,Radio mentions during morning program\n';

    const encodedUri = encodeURI('data:text/csv;charset=utf-8,' + csvContent);
    const link = document.createElement('a');
    link.setAttribute('href', encodedUri);
    link.setAttribute('download', 'boona_sales_leads_template.csv');
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setFileName(file.name);
    setErrorMsg(null);

    const reader = new FileReader();
    reader.onload = async (event) => {
      try {
        const text = event.target?.result as string;
        setCsvRawText(text);
        processCsvText(text);
      } catch (err: any) {
        setErrorMsg('Error reading file: ' + err?.message);
      }
    };
    reader.readAsText(file);
  };

  const processCsvText = async (text: string) => {
    setIsProcessing(true);
    setErrorMsg(null);
    try {
      const rows = parseCsvText(text);
      if (rows.length === 0) {
        setErrorMsg('CSV file is empty or headers could not be recognized.');
        setIsProcessing(false);
        return;
      }

      const preview = await previewCsvImport(rows);
      setPreviewData(preview);
      setStep('preview');
    } catch (err: any) {
      setErrorMsg('Failed to process CSV: ' + err?.message);
    } finally {
      setIsProcessing(false);
    }
  };

  const handleExecuteImport = async () => {
    if (!previewData) return;

    setIsProcessing(true);
    setErrorMsg(null);
    try {
      const result = await commitCsvImport(previewData.rows, {
        skipDuplicates,
        assignedSalesperson: 'Willis K.',
      });

      setCommitResult(result);
      setStep('result');
      if (onImportComplete) {
        onImportComplete();
      }
    } catch (err: any) {
      setErrorMsg('Import failed: ' + err?.message);
    } finally {
      setIsProcessing(false);
    }
  };

  const resetAll = () => {
    setStep('upload');
    setFileName(null);
    setCsvRawText('');
    setPreviewData(null);
    setCommitResult(null);
    setErrorMsg(null);
  };

  const filteredPreviewRows = previewData
    ? previewData.rows.filter((r) => {
        if (rowStatusFilter === 'ALL') return true;
        return r.status === rowStatusFilter;
      })
    : [];

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 backdrop-blur-xs p-4 animate-fade-in">
      <div
        id="csv-import-modal-card"
        className="bg-white rounded-2xl max-w-3xl w-full p-6 shadow-2xl border border-slate-200 space-y-5 max-h-[90vh] overflow-y-auto"
      >
        {/* Header */}
        <div className="flex items-center justify-between pb-3 border-b border-slate-100">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-orange-100 flex items-center justify-center text-orange-600">
              <FileSpreadsheet className="w-5 h-5" />
            </div>
            <div>
              <h3 className="font-bold text-slate-900 text-base">Import Leads via CSV</h3>
              <p className="text-xs text-slate-500">
                5-step preview & commit with duplicate validation & 7-dimension scoring
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="w-8 h-8 rounded-full bg-slate-100 flex items-center justify-center text-slate-400 hover:text-slate-700"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Step Indicator */}
        <div className="flex items-center justify-between bg-slate-50 p-2.5 rounded-xl border border-slate-200 text-xs">
          <div className="flex items-center gap-2">
            <span
              className={`w-5 h-5 rounded-full flex items-center justify-center font-bold text-2xs ${
                step === 'upload' ? 'bg-orange-600 text-white' : 'bg-emerald-500 text-white'
              }`}
            >
              1
            </span>
            <span className={step === 'upload' ? 'font-bold text-slate-900' : 'text-slate-500'}>Upload File</span>
          </div>
          <ArrowRight className="w-3.5 h-3.5 text-slate-300" />
          <div className="flex items-center gap-2">
            <span
              className={`w-5 h-5 rounded-full flex items-center justify-center font-bold text-2xs ${
                step === 'preview'
                  ? 'bg-orange-600 text-white'
                  : step === 'result'
                  ? 'bg-emerald-500 text-white'
                  : 'bg-slate-200 text-slate-600'
              }`}
            >
              2
            </span>
            <span className={step === 'preview' ? 'font-bold text-slate-900' : 'text-slate-500'}>
              Validate & Preview
            </span>
          </div>
          <ArrowRight className="w-3.5 h-3.5 text-slate-300" />
          <div className="flex items-center gap-2">
            <span
              className={`w-5 h-5 rounded-full flex items-center justify-center font-bold text-2xs ${
                step === 'result' ? 'bg-emerald-600 text-white' : 'bg-slate-200 text-slate-600'
              }`}
            >
              3
            </span>
            <span className={step === 'result' ? 'font-bold text-slate-900' : 'text-slate-500'}>
              Commit Summary
            </span>
          </div>
        </div>

        {errorMsg && (
          <div className="p-3 bg-red-50 text-red-700 text-xs rounded-xl border border-red-200 flex items-center gap-2">
            <AlertCircle className="w-4 h-4 shrink-0" />
            <span>{errorMsg}</span>
          </div>
        )}

        {/* STEP 1: Upload */}
        {step === 'upload' && (
          <div className="space-y-4 text-xs">
            <div className="flex items-center justify-between p-3.5 bg-orange-50/50 rounded-xl border border-orange-200/80">
              <div>
                <span className="font-bold text-slate-900 block">Download Official Boona Sales Template</span>
                <span className="text-slate-500">
                  Pre-configured headers with Western Uganda districts and commercial fields
                </span>
              </div>
              <button
                onClick={handleDownloadTemplate}
                className="flex items-center gap-1.5 px-3 py-1.5 bg-white border border-slate-200 hover:bg-slate-100 text-slate-700 rounded-lg text-xs font-semibold shadow-2xs"
              >
                <Download className="w-3.5 h-3.5" />
                <span>Download Template</span>
              </button>
            </div>

            <label className="border-2 border-dashed border-slate-300 hover:border-orange-500 rounded-2xl p-8 flex flex-col items-center justify-center gap-2 cursor-pointer bg-slate-50/50 hover:bg-orange-50/20 transition-all text-center">
              <Upload className="w-8 h-8 text-orange-600" />
              <span className="font-bold text-slate-800">
                {fileName ? fileName : 'Click to select or drag & drop CSV file'}
              </span>
              <span className="text-slate-400">Supports comma-separated (.csv) format</span>
              <input type="file" accept=".csv" onChange={handleFileChange} className="hidden" />
            </label>

            {isProcessing && (
              <div className="flex items-center justify-center gap-2 py-4 text-orange-600 font-semibold">
                <RefreshCw className="w-4 h-4 animate-spin" />
                <span>Parsing CSV and evaluating duplicate records...</span>
              </div>
            )}
          </div>
        )}

        {/* STEP 2: Preview & Validation */}
        {step === 'preview' && previewData && (
          <div className="space-y-4 text-xs">
            {/* Metric Summary Cards */}
            <div className="grid grid-cols-4 gap-2.5">
              <div
                onClick={() => setRowStatusFilter('ALL')}
                className={`p-3 rounded-xl border cursor-pointer transition-all ${
                  rowStatusFilter === 'ALL'
                    ? 'bg-slate-900 text-white border-slate-900'
                    : 'bg-white text-slate-800 border-slate-200 hover:border-slate-300'
                }`}
              >
                <div className="text-2xs font-semibold opacity-75">Total Rows</div>
                <div className="text-lg font-bold">{previewData.totalRows}</div>
              </div>

              <div
                onClick={() => setRowStatusFilter('VALID')}
                className={`p-3 rounded-xl border cursor-pointer transition-all ${
                  rowStatusFilter === 'VALID'
                    ? 'bg-emerald-600 text-white border-emerald-600'
                    : 'bg-emerald-50 text-emerald-900 border-emerald-200 hover:border-emerald-300'
                }`}
              >
                <div className="text-2xs font-semibold opacity-75">Valid & Ready</div>
                <div className="text-lg font-bold">{previewData.validCount}</div>
              </div>

              <div
                onClick={() => setRowStatusFilter('DUPLICATE')}
                className={`p-3 rounded-xl border cursor-pointer transition-all ${
                  rowStatusFilter === 'DUPLICATE'
                    ? 'bg-amber-600 text-white border-amber-600'
                    : 'bg-amber-50 text-amber-900 border-amber-200 hover:border-amber-300'
                }`}
              >
                <div className="text-2xs font-semibold opacity-75">Duplicates</div>
                <div className="text-lg font-bold">{previewData.duplicateCount}</div>
              </div>

              <div
                onClick={() => setRowStatusFilter('INVALID')}
                className={`p-3 rounded-xl border cursor-pointer transition-all ${
                  rowStatusFilter === 'INVALID'
                    ? 'bg-rose-600 text-white border-rose-600'
                    : 'bg-rose-50 text-rose-900 border-rose-200 hover:border-rose-300'
                }`}
              >
                <div className="text-2xs font-semibold opacity-75">Invalid Rows</div>
                <div className="text-lg font-bold">{previewData.invalidCount}</div>
              </div>
            </div>

            {/* Duplicate policy options */}
            <div className="p-3 bg-slate-50 rounded-xl border border-slate-200 flex items-center justify-between">
              <div>
                <span className="font-bold text-slate-800 block">Duplicate Handling Policy</span>
                <span className="text-slate-500">
                  {skipDuplicates
                    ? 'Skip existing companies & leads to prevent duplicate records'
                    : 'Force-import all rows even if company already exists'}
                </span>
              </div>
              <label className="flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={skipDuplicates}
                  onChange={(e) => setSkipDuplicates(e.target.checked)}
                  className="rounded text-orange-600 focus:ring-orange-500"
                />
                <span className="font-semibold text-slate-700">Skip Duplicates</span>
              </label>
            </div>

            {/* Preview Rows Table */}
            <div className="border border-slate-200 rounded-xl overflow-hidden max-h-56 overflow-y-auto">
              <table className="w-full text-left text-xs border-collapse">
                <thead className="bg-slate-50 border-b border-slate-200 text-slate-500 font-semibold sticky top-0">
                  <tr>
                    <th className="py-2 px-3">#</th>
                    <th className="py-2 px-3">Company</th>
                    <th className="py-2 px-3">District / Industry</th>
                    <th className="py-2 px-3">Contact</th>
                    <th className="py-2 px-3">Status</th>
                    <th className="py-2 px-3">Details / Validation</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-slate-700">
                  {filteredPreviewRows.map((r) => (
                    <tr key={r.rowNumber} className="hover:bg-slate-50/50">
                      <td className="py-2 px-3 text-slate-400 font-mono">{r.rowNumber}</td>
                      <td className="py-2 px-3 font-semibold text-slate-900">
                        {r.data.companyName || <span className="text-rose-500 italic">[Missing Name]</span>}
                      </td>
                      <td className="py-2 px-3 text-slate-500">
                        {r.data.district} • {r.data.industry}
                      </td>
                      <td className="py-2 px-3">
                        {r.data.contactName ? (
                          <span>
                            {r.data.contactName} ({r.data.contactPhone || r.data.phone})
                          </span>
                        ) : (
                          <span className="text-slate-400">—</span>
                        )}
                      </td>
                      <td className="py-2 px-3">
                        <span
                          className={`px-2 py-0.5 rounded-full text-2xs font-semibold ${
                            r.status === 'VALID'
                              ? 'bg-emerald-100 text-emerald-800'
                              : r.status === 'DUPLICATE'
                              ? 'bg-amber-100 text-amber-800'
                              : 'bg-rose-100 text-rose-800'
                          }`}
                        >
                          {r.status}
                        </span>
                      </td>
                      <td className="py-2 px-3 text-2xs">
                        {r.errors.length > 0 && <span className="text-rose-600 font-medium">{r.errors.join('; ')}</span>}
                        {r.duplicates.length > 0 && (
                          <span className="text-amber-700 font-medium">{r.duplicates.map((d) => d.message).join('; ')}</span>
                        )}
                        {r.errors.length === 0 && r.duplicates.length === 0 && (
                          <span className="text-emerald-600">Ready for CRM</span>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* STEP 3: Result Summary */}
        {step === 'result' && commitResult && (
          <div className="space-y-4 text-xs">
            <div className="p-4 bg-emerald-50 border border-emerald-200 rounded-xl flex items-center gap-3">
              <CheckCircle2 className="w-8 h-8 text-emerald-600 shrink-0" />
              <div>
                <h4 className="font-bold text-emerald-950 text-sm">Batch Import Completed Successfully</h4>
                <p className="text-emerald-800 mt-0.5">
                  Records have been committed to the CRM and deterministic scores were computed.
                </p>
              </div>
            </div>

            <div className="grid grid-cols-3 gap-3">
              <div className="p-3 bg-white border border-slate-200 rounded-xl text-center">
                <div className="text-2xs text-slate-400 uppercase font-semibold">Leads Created</div>
                <div className="text-xl font-bold text-slate-900 mt-1">{commitResult.leadsCreated}</div>
              </div>
              <div className="p-3 bg-white border border-slate-200 rounded-xl text-center">
                <div className="text-2xs text-slate-400 uppercase font-semibold">Companies Created</div>
                <div className="text-xl font-bold text-slate-900 mt-1">{commitResult.companiesCreated}</div>
              </div>
              <div className="p-3 bg-white border border-slate-200 rounded-xl text-center">
                <div className="text-2xs text-slate-400 uppercase font-semibold">Contacts Created</div>
                <div className="text-xl font-bold text-slate-900 mt-1">{commitResult.contactsCreated}</div>
              </div>
            </div>

            {commitResult.skippedDuplicatesCount > 0 && (
              <div className="p-3 bg-amber-50 border border-amber-200 rounded-xl text-amber-800">
                <span className="font-bold">{commitResult.skippedDuplicatesCount} Duplicate records skipped</span> based
                on your import policy.
              </div>
            )}

            {commitResult.errors.length > 0 && (
              <div className="p-3 bg-rose-50 border border-rose-200 rounded-xl text-rose-800 space-y-1">
                <span className="font-bold block">Rows with errors:</span>
                <ul className="list-disc pl-4 space-y-0.5 text-2xs">
                  {commitResult.errors.map((err, i) => (
                    <li key={i}>
                      Row {err.rowNumber}: {err.message}
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </div>
        )}

        {/* Footer Actions */}
        <div className="flex items-center justify-between pt-3 border-t border-slate-100 text-xs">
          {step === 'preview' ? (
            <button
              onClick={resetAll}
              className="px-4 py-2 bg-slate-100 text-slate-700 hover:bg-slate-200 rounded-xl font-semibold"
            >
              Choose Different File
            </button>
          ) : (
            <div />
          )}

          <div className="flex items-center gap-2">
            <button
              onClick={onClose}
              className="px-4 py-2 text-slate-600 hover:bg-slate-100 rounded-xl font-medium"
            >
              {step === 'result' ? 'Close' : 'Cancel'}
            </button>

            {step === 'preview' && (
              <button
                onClick={handleExecuteImport}
                disabled={isProcessing || !previewData || previewData.validCount + (skipDuplicates ? 0 : previewData.duplicateCount) === 0}
                className="px-5 py-2 bg-orange-600 hover:bg-orange-700 text-white rounded-xl font-semibold shadow-xs flex items-center gap-1.5 disabled:opacity-50 disabled:cursor-not-allowed"
              >
                {isProcessing ? (
                  <>
                    <RefreshCw className="w-4 h-4 animate-spin" />
                    Committing...
                  </>
                ) : (
                  <>
                    <CheckCircle2 className="w-4 h-4" />
                    Commit Valid Records
                  </>
                )}
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
