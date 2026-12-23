import React, { useState, useEffect, useMemo, useRef } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import {
  Layers,
  CheckCircle2,
  AlertCircle,
  Loader2,
  ArrowRight,
  ChevronLeft,
  ChevronRight,
  ShieldCheck,
  RotateCcw,
  Star,
  Calculator,
  PenTool,
  Upload,
  CreditCard,
  ExternalLink,
  Package,
  Calendar,
  Clock,
} from 'lucide-react';
import { WebForm, WebFormField } from '../types/form';
import { formService } from '../services/formService';
import { bookingService } from '../modules/scheduler/services/bookingService';
import { TimeSlot } from '../modules/scheduler/types';
import {
  evaluateConditionPredicate,
  evaluateFormConditionalLogic,
} from '../utils/formConditionalEngine';

/**
 * Safe recursive-descent arithmetic parser (no eval / no Function).
 */
function parseSafeArithmetic(expression: string): number {
  const tokens = expression.match(/(\d+(?:\.\d+)?|[+\-*/()])/g);
  if (!tokens || tokens.length === 0) return 0;

  let pos = 0;
  const peek = () => tokens[pos];
  const consume = () => tokens[pos++];

  const parseExpression = (): number => {
    let left = parseTerm();
    while (peek() === '+' || peek() === '-') {
      const op = consume();
      const right = parseTerm();
      left = op === '+' ? left + right : left - right;
    }
    return left;
  };

  const parseTerm = (): number => {
    let left = parseFactor();
    while (peek() === '*' || peek() === '/') {
      const op = consume();
      const right = parseFactor();
      left = op === '/' ? (right === 0 ? 0 : left / right) : left * right;
    }
    return left;
  };

  const parseFactor = (): number => {
    if (peek() === '-') {
      consume();
      return -parseFactor();
    }
    if (peek() === '+') {
      consume();
      return parseFactor();
    }
    if (peek() === '(') {
      consume();
      const val = parseExpression();
      if (peek() === ')') consume();
      return val;
    }
    const num = Number(consume());
    return Number.isFinite(num) ? num : 0;
  };

  const result = parseExpression();
  return Number.isFinite(result) ? Math.round(result * 100) / 100 : 0;
}

function getNumericValueForField(field: WebFormField, rawValue: any): number {
  if (rawValue === undefined || rawValue === null || rawValue === '') return 0;

  if (Array.isArray(rawValue)) {
    return rawValue.reduce((sum, item) => {
      const matchedOpt = (field.options || []).find((o) => o.value === item);
      if (matchedOpt && typeof matchedOpt.pricingOrScoreValue === 'number') {
        return sum + matchedOpt.pricingOrScoreValue;
      }
      const parsed = Number(item);
      return sum + (Number.isFinite(parsed) ? parsed : 0);
    }, 0);
  }

  if (field.options && field.options.length > 0) {
    const matchedOpt = field.options.find((o) => o.value === String(rawValue));
    if (matchedOpt && typeof matchedOpt.pricingOrScoreValue === 'number') {
      return matchedOpt.pricingOrScoreValue;
    }
  }

  const parsed = Number(rawValue);
  if (Number.isFinite(parsed)) {
    return field.pricingOrScoreValue ? parsed * field.pricingOrScoreValue : parsed;
  }
  return field.pricingOrScoreValue || 0;
}

function evaluatePublicFormState(form: WebForm, answers: Record<string, any>) {
  const fields = form.fieldsSchema?.length ? form.fieldsSchema : form.fields || [];
  const legacyEval = evaluateFormConditionalLogic(fields, answers, form.conditionalRules || []);

  const visibility: Record<string, boolean> = { ...legacyEval.visibility };
  const required: Record<string, boolean> = { ...legacyEval.required };
  const logicRules = form.logicRules || [];
  let matchedEndingId: string | null = null;

  logicRules.forEach((rule) => {
    rule.actions.forEach((action) => {
      if (action.type === 'SHOW_FIELD' && action.targetId) {
        visibility[action.targetId] = false;
      }
    });
  });

  logicRules.forEach((rule) => {
    if (!rule.conditions || rule.conditions.length === 0) return;
    const isMatch =
      rule.matchType === 'ANY'
        ? rule.conditions.some((c) => evaluateConditionPredicate(c, answers))
        : rule.conditions.every((c) => evaluateConditionPredicate(c, answers));

    if (!isMatch) return;
    rule.actions.forEach((action) => {
      if (action.type === 'SHOW_FIELD' && action.targetId) {
        visibility[action.targetId] = true;
      } else if (action.type === 'HIDE_FIELD' && action.targetId) {
        visibility[action.targetId] = false;
        required[action.targetId] = false;
      } else if (action.type === 'ROUTE_ENDING' && action.targetId) {
        matchedEndingId = action.targetId;
      }
    });
  });

  const visibleFields = fields.filter((f) => visibility[f.id] !== false);

  const scoreTotal = visibleFields.reduce(
    (sum, f) => sum + getNumericValueForField(f, answers[f.id]),
    0
  );

  const calc = form.calculatorConfig;
  let subtotalZar = 0;
  let vatAmountZar = 0;
  let totalZar = 0;

  if (calc?.enabled) {
    const formulaSource = (calc.formula || '').trim();
    if (formulaSource) {
      const substituted = formulaSource.replace(/\{\{\s*([a-zA-Z0-9_.-]+)\s*\}\}/g, (_, key) => {
        if (calc.variables && calc.variables[key] !== undefined) {
          const v = Number(calc.variables[key]);
          return Number.isFinite(v) ? String(v) : '0';
        }
        const field = fields.find((f) => f.id === key);
        if (!field || visibility[field.id] === false) return '0';
        return String(getNumericValueForField(field, answers[field.id]));
      });
      subtotalZar = parseSafeArithmetic(substituted);
    } else {
      subtotalZar = Math.round(scoreTotal * 100) / 100;
    }
    vatAmountZar = calc.includeVat15 ? Math.round(subtotalZar * 0.15 * 100) / 100 : 0;
    totalZar = Math.round((subtotalZar + vatAmountZar) * 100) / 100;
  }

  const endings = form.endings || [];
  const matchedEnding =
    (matchedEndingId ? endings.find((e) => e.id === matchedEndingId) : null) ||
    endings.find((e) => e.isDefault) ||
    endings[0] ||
    null;

  return {
    fields,
    visibleFields,
    visibility,
    required,
    scoreTotal: Math.round(scoreTotal),
    subtotalZar,
    vatAmountZar,
    totalZar,
    matchedEnding,
  };
}

/**
 * Interactive HTML5 Canvas E-Signature Pad
 */
const SignaturePadInput: React.FC<{
  value?: string;
  onChange: (dataUrl: string) => void;
}> = ({ value, onChange }) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const drawingRef = useRef(false);

  const getPoint = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current;
    if (!canvas) return { x: 0, y: 0 };
    const rect = canvas.getBoundingClientRect();
    return {
      x: ((e.clientX - rect.left) * canvas.width) / rect.width,
      y: ((e.clientY - rect.top) * canvas.height) / rect.height,
    };
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext('2d');
    if (!canvas || !ctx) return;
    drawingRef.current = true;
    const { x, y } = getPoint(e);
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.strokeStyle = '#e2e8f0';
    ctx.lineWidth = 2.2;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!drawingRef.current) return;
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext('2d');
    if (!canvas || !ctx) return;
    const { x, y } = getPoint(e);
    ctx.lineTo(x, y);
    ctx.stroke();
  };

  const handlePointerUp = () => {
    if (!drawingRef.current) return;
    drawingRef.current = false;
    const canvas = canvasRef.current;
    if (canvas) {
      onChange(canvas.toDataURL('image/png'));
    }
  };

  const handleClear = () => {
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext('2d');
    if (canvas && ctx) {
      ctx.clearRect(0, 0, canvas.width, canvas.height);
    }
    onChange('');
  };

  return (
    <div className="space-y-2">
      <div className="relative rounded-xl border border-slate-700 bg-slate-950/90 overflow-hidden">
        <canvas
          ref={canvasRef}
          width={560}
          height={150}
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={handlePointerUp}
          onPointerLeave={handlePointerUp}
          className="w-full h-36 touch-none cursor-crosshair block"
        />
        {!value && (
          <div className="pointer-events-none absolute inset-0 flex items-center justify-center text-xs text-slate-500 gap-1.5">
            <PenTool className="w-3.5 h-3.5" />
            <span>Sign here with mouse or touch</span>
          </div>
        )}
      </div>
      <div className="flex items-center justify-between text-[11px] text-slate-400">
        <span>{value ? 'Signature captured' : 'Awaiting signature'}</span>
        {value && (
          <button
            type="button"
            onClick={handleClear}
            className="text-rose-400 hover:text-rose-300 font-semibold"
          >
            Clear Signature
          </button>
        )}
      </div>
    </div>
  );
};

/**
 * Live Scheduler Date & Time Slot Picker (linked to src/modules/scheduler)
 */
const SchedulerSlotPicker: React.FC<{
  field: WebFormField;
  value?: string;
  onChange: (isoStartTime: string) => void;
}> = ({ field, value, onChange }) => {
  const todayStr = new Date().toISOString().slice(0, 10);
  const [selectedDate, setSelectedDate] = useState<string>(
    value && value.length >= 10 ? value.slice(0, 10) : todayStr
  );
  const [slots, setSlots] = useState<TimeSlot[]>([]);
  const [loadingSlots, setLoadingSlots] = useState(false);

  useEffect(() => {
    if (!field.schedulerHostUserId || !selectedDate) return;
    let active = true;
    setLoadingSlots(true);
    bookingService
      .getPublicSlots(field.schedulerHostUserId, selectedDate, field.schedulerBookingTypeId)
      .then((res) => {
        if (active) setSlots(res);
      })
      .catch(() => {
        if (active) setSlots([]);
      })
      .finally(() => {
        if (active) setLoadingSlots(false);
      });
    return () => {
      active = false;
    };
  }, [field.schedulerHostUserId, field.schedulerBookingTypeId, selectedDate]);

  return (
    <div className="p-4 rounded-xl bg-slate-950/75 border border-slate-800 space-y-3">
      <div className="flex items-center justify-between gap-2 text-xs">
        <span className="font-semibold text-indigo-300 flex items-center gap-1.5">
          <Calendar className="w-3.5 h-3.5" />
          {field.schedulerBookingTypeTitle || 'Available Booking Slots'}
        </span>
        {field.schedulerDurationMinutes && (
          <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-slate-800 text-slate-300 flex items-center gap-1">
            <Clock className="w-2.5 h-2.5" />
            {field.schedulerDurationMinutes} min
          </span>
        )}
      </div>

      <div>
        <label className="text-[11px] text-slate-400 block mb-1">Choose a Date</label>
        <input
          type="date"
          min={todayStr}
          value={selectedDate}
          onChange={(e) => setSelectedDate(e.target.value)}
          className="w-full px-3 py-2 bg-slate-900 border border-slate-700 rounded-lg text-xs text-slate-100 focus:outline-none focus:border-indigo-500"
        />
      </div>

      <div className="space-y-1.5">
        <label className="text-[11px] text-slate-400 block">Available Times</label>
        {loadingSlots ? (
          <div className="py-4 flex items-center justify-center gap-2 text-xs text-slate-400">
            <Loader2 className="w-3.5 h-3.5 animate-spin text-indigo-400" />
            <span>Loading available slots...</span>
          </div>
        ) : slots.length === 0 ? (
          <div className="p-3 rounded-lg bg-slate-900/70 border border-slate-800 text-xs text-slate-400 text-center">
            No open slots on this date. Please pick another day.
          </div>
        ) : (
          <div className="grid grid-cols-3 sm:grid-cols-4 gap-2 max-h-44 overflow-y-auto pr-1">
            {slots.map((slot) => {
              const isSelected = value === slot.startTime;
              const timeLabel = new Date(slot.startTime).toLocaleTimeString([], {
                hour: '2-digit',
                minute: '2-digit',
              });
              return (
                <button
                  type="button"
                  key={slot.startTime}
                  onClick={() => onChange(slot.startTime)}
                  className={`py-2 px-2 rounded-lg border text-xs font-mono font-semibold transition-all cursor-pointer ${
                    isSelected
                      ? 'bg-indigo-600 border-indigo-400 text-white shadow-sm'
                      : 'bg-slate-900 border-slate-800 text-slate-200 hover:border-indigo-500/50'
                  }`}
                >
                  {timeLabel}
                </button>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
};

export const PublicWebFormPage: React.FC = () => {
  const { formId } = useParams<{ formId: string }>();
  const navigate = useNavigate();

  const [form, setForm] = useState<WebForm | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [formValues, setFormValues] = useState<Record<string, any>>({});
  const [popiaAccepted, setPopiaAccepted] = useState(false);
  const [currentStep, setCurrentStep] = useState(0);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [submitting, setSubmitting] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [submissionResult, setSubmissionResult] = useState<any | null>(null);

  const storageKey = formId ? `shogun_form_draft_${formId}` : null;

  useEffect(() => {
    if (!formId) return;
    loadForm();
  }, [formId]);

  // Persist partial progress to localStorage
  useEffect(() => {
    if (!storageKey || !form || submitted) return;
    try {
      localStorage.setItem(storageKey, JSON.stringify(formValues));
    } catch {
      // ignore storage quota errors
    }
  }, [formValues, storageKey, form, submitted]);

  const loadForm = async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await formService.getPublicForm(formId!);
      if (data) {
        setForm(data);
        const fields = data.fieldsSchema?.length ? data.fieldsSchema : data.fields || [];
        const initial: Record<string, any> = {};
        fields.forEach((f) => {
          if (f.defaultValue !== undefined) initial[f.id] = f.defaultValue;
        });

        // Restore partial progress from localStorage if available
        if (storageKey) {
          try {
            const savedRaw = localStorage.getItem(storageKey);
            if (savedRaw) {
              Object.assign(initial, JSON.parse(savedRaw));
            }
          } catch {
            // ignore corrupt draft
          }
        }
        setFormValues(initial);
      } else {
        setError('This web form is currently unavailable or unpublished.');
      }
    } catch (err: any) {
      setError(err.message || 'Failed to load web form.');
    } finally {
      setLoading(false);
    }
  };

  const state = useMemo(
    () =>
      form
        ? evaluatePublicFormState(form, formValues)
        : {
            fields: [] as WebFormField[],
            visibleFields: [] as WebFormField[],
            visibility: {} as Record<string, boolean>,
            required: {} as Record<string, boolean>,
            scoreTotal: 0,
            subtotalZar: 0,
            vatAmountZar: 0,
            totalZar: 0,
            matchedEnding: null,
          },
    [form, formValues]
  );

  const safeStep = Math.min(currentStep, Math.max(state.visibleFields.length - 1, 0));
  const activeStepField = state.visibleFields[safeStep] || null;
  const isStepByStep = form?.layoutMode === 'STEP_BY_STEP';
  const primaryColor =
    form?.themeConfig?.primaryColor || form?.styling?.primaryColor || '#6366f1';
  const bgColor = form?.themeConfig?.backgroundColor || '#0f172a';
  const buttonStyle = form?.themeConfig?.buttonStyle || 'rounded';
  const buttonRadiusClass =
    buttonStyle === 'pill'
      ? 'rounded-full'
      : buttonStyle === 'square'
      ? 'rounded-none'
      : 'rounded-xl';

  const handleInputChange = (fieldId: string, value: any) => {
    setFormValues((prev) => ({ ...prev, [fieldId]: value }));
    if (errors[fieldId]) {
      setErrors((prev) => {
        const next = { ...prev };
        delete next[fieldId];
        return next;
      });
    }
  };

  const validateSingleField = (field: WebFormField): string | null => {
    if (field.type === 'statement' || field.type === 'calculator_display') return null;
    const isRequired = state.required[field.id];
    const val = formValues[field.id];

    const isEmpty =
      val === undefined ||
      val === null ||
      (typeof val === 'string' && val.trim() === '') ||
      (Array.isArray(val) && val.length === 0) ||
      (typeof val === 'object' && !Array.isArray(val) && Object.keys(val).length === 0);

    if (isRequired && isEmpty) {
      return `${field.label} is required.`;
    }

    if (!isEmpty && field.type === 'email') {
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(String(val).trim())) {
        return 'Please enter a valid email address.';
      }
    }

    if (!isEmpty && field.type === 'sa_id') {
      if (!/^\d{13}$/.test(String(val).replace(/\s+/g, ''))) {
        return 'South African ID must be 13 digits.';
      }
    }

    return null;
  };

  const validateAllVisibleFields = (): boolean => {
    if (!form) return false;
    const newErrors: Record<string, string> = {};

    state.visibleFields.forEach((field) => {
      const err = validateSingleField(field);
      if (err) newErrors[field.id] = err;
    });

    if (form.popiaConsentConfig?.required && !popiaAccepted) {
      newErrors._popia = 'Please accept the POPIA consent statement before submitting.';
    }

    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  const handleNextStep = () => {
    if (!activeStepField) return;
    const err = validateSingleField(activeStepField);
    if (err) {
      setErrors((prev) => ({ ...prev, [activeStepField.id]: err }));
      return;
    }
    setCurrentStep((s) => Math.min(state.visibleFields.length - 1, s + 1));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!validateAllVisibleFields() || !form) return;

    setSubmitting(true);
    try {
      const payload = {
        ...formValues,
        _popiaConsentAccepted: form.popiaConsentConfig?.required ? popiaAccepted : undefined,
        _calculatedTotalZar: form.calculatorConfig?.enabled ? state.totalZar : undefined,
        _scoreTotal: state.scoreTotal,
        _matchedEndingId: state.matchedEnding?.id,
      };
      const result = await formService.submitPublicForm(form.slug || form.id, payload);
      setSubmissionResult(result);
      setSubmitted(true);
      if (storageKey) {
        try {
          localStorage.removeItem(storageKey);
        } catch {
          // ignore
        }
      }
    } catch (err: any) {
      const serverMsg = err?.response?.data?.error || err?.message || 'Unknown error';
      alert(`Submission error: ${serverMsg}`);
    } finally {
      setSubmitting(false);
    }
  };

  const handleReset = () => {
    setFormValues({});
    setPopiaAccepted(false);
    setCurrentStep(0);
    setErrors({});
    setSubmitted(false);
    setSubmissionResult(null);
  };

  const renderFieldControl = (field: WebFormField) => {
    const val = formValues[field.id];
    const hasError = Boolean(errors[field.id]);
    const inputClass = `w-full px-3.5 py-2.5 bg-slate-950/75 border rounded-xl text-xs text-slate-100 focus:outline-none transition-all ${
      hasError
        ? 'border-rose-500/80 focus:border-rose-500'
        : 'border-slate-800 focus:border-indigo-500'
    }`;

    switch (field.type) {
      case 'statement':
        return (
          <div className="p-4 rounded-xl bg-indigo-500/10 border border-indigo-500/20 text-xs text-slate-200 leading-relaxed">
            {field.description || field.helpText || field.label}
          </div>
        );

      case 'catalog_items': {
        const allowMulti = field.catalogAllowMultiple !== false;
        const selectedArr: string[] = Array.isArray(val) ? val : val ? [String(val)] : [];
        const catalogOpts = field.options || [];
        return (
          <div className="space-y-2">
            {catalogOpts.length === 0 ? (
              <div className="p-3.5 rounded-xl bg-slate-950/60 border border-slate-800 text-xs text-slate-500">
                No catalog items available.
              </div>
            ) : (
              catalogOpts.map((opt) => {
                const isPicked = selectedArr.includes(opt.value);
                return (
                  <button
                    type="button"
                    key={opt.value}
                    onClick={() => {
                      if (allowMulti) {
                        const next = isPicked
                          ? selectedArr.filter((v) => v !== opt.value)
                          : [...selectedArr, opt.value];
                        handleInputChange(field.id, next);
                      } else {
                        handleInputChange(field.id, isPicked ? '' : opt.value);
                      }
                    }}
                    className={`w-full text-left px-3.5 py-3 rounded-xl border text-xs flex items-center justify-between gap-3 transition-all cursor-pointer ${
                      isPicked
                        ? 'bg-indigo-600/20 border-indigo-500 text-white shadow-sm'
                        : 'bg-slate-950/60 border-slate-800 text-slate-300 hover:border-slate-700'
                    }`}
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <div
                        className={`w-8 h-8 rounded-lg flex items-center justify-center shrink-0 ${
                          isPicked
                            ? 'bg-indigo-500/30 text-indigo-300'
                            : 'bg-slate-900 text-slate-400'
                        }`}
                      >
                        <Package className="w-4 h-4" />
                      </div>
                      <div className="min-w-0">
                        <span className="font-semibold block truncate">{opt.label}</span>
                        {opt.sku && (
                          <span className="text-[10px] font-mono text-slate-500">{opt.sku}</span>
                        )}
                      </div>
                    </div>
                    <span className="text-xs font-mono font-bold text-emerald-400 shrink-0">
                      R {(opt.pricingOrScoreValue || 0).toLocaleString('en-ZA', { minimumFractionDigits: 2 })}
                    </span>
                  </button>
                );
              })
            )}
          </div>
        );
      }

      case 'calculator_display':
        return (
          <div className="p-4 rounded-xl bg-emerald-950/40 border border-emerald-500/30 flex items-center justify-between">
            <div>
              <span className="text-[10px] uppercase font-mono text-emerald-400 block">
                Estimated Total{' '}
                {form?.calculatorConfig?.includeVat15 ? '(Incl. 15% VAT)' : '(Excl. VAT)'}
              </span>
              <span className="text-2xl font-extrabold text-white font-mono">
                R {state.totalZar.toLocaleString('en-ZA', { minimumFractionDigits: 2 })}
              </span>
              {form?.calculatorConfig?.includeVat15 && (
                <span className="text-[11px] text-slate-400 font-mono block mt-0.5">
                  Subtotal: R {state.subtotalZar.toFixed(2)} + VAT: R {state.vatAmountZar.toFixed(2)}
                </span>
              )}
            </div>
            <Calculator className="w-7 h-7 text-emerald-400" />
          </div>
        );

      case 'select':
      case 'dropdown':
        return (
          <select
            value={val || ''}
            onChange={(e) => handleInputChange(field.id, e.target.value)}
            className={inputClass}
          >
            <option value="">Select an option...</option>
            {(field.options || []).map((opt) => (
              <option key={opt.value} value={opt.value}>
                {opt.label}
                {opt.pricingOrScoreValue ? ` (+R ${opt.pricingOrScoreValue})` : ''}
              </option>
            ))}
          </select>
        );

      case 'single_choice':
      case 'radio':
        return (
          <div className="space-y-2">
            {(field.options || []).map((opt) => {
              const selected = val === opt.value;
              return (
                <button
                  type="button"
                  key={opt.value}
                  onClick={() => handleInputChange(field.id, opt.value)}
                  className={`w-full text-left px-3.5 py-2.5 rounded-xl border text-xs flex items-center justify-between transition-all cursor-pointer ${
                    selected
                      ? 'bg-indigo-600/20 border-indigo-500 text-white shadow-sm'
                      : 'bg-slate-950/60 border-slate-800 text-slate-300 hover:border-slate-700'
                  }`}
                >
                  <span className="flex items-center gap-2.5">
                    <span
                      className={`w-4 h-4 rounded-full border flex items-center justify-center ${
                        selected ? 'border-indigo-400 bg-indigo-500' : 'border-slate-600'
                      }`}
                    >
                      {selected && <span className="w-1.5 h-1.5 rounded-full bg-white" />}
                    </span>
                    {opt.label}
                  </span>
                  {opt.pricingOrScoreValue ? (
                    <span className="text-[11px] font-mono text-emerald-400">
                      +R {opt.pricingOrScoreValue}
                    </span>
                  ) : null}
                </button>
              );
            })}
          </div>
        );

      case 'multi_choice':
      case 'checkbox': {
        const arr: string[] = Array.isArray(val) ? val : [];
        return (
          <div className="space-y-2">
            {(field.options || []).map((opt) => {
              const checked = arr.includes(opt.value);
              return (
                <label
                  key={opt.value}
                  className={`px-3.5 py-2.5 rounded-xl border text-xs flex items-center justify-between cursor-pointer transition-all ${
                    checked
                      ? 'bg-indigo-600/20 border-indigo-500 text-white'
                      : 'bg-slate-950/60 border-slate-800 text-slate-300 hover:border-slate-700'
                  }`}
                >
                  <span className="flex items-center gap-2.5">
                    <input
                      type="checkbox"
                      checked={checked}
                      onChange={() => {
                        const next = checked
                          ? arr.filter((v) => v !== opt.value)
                          : [...arr, opt.value];
                        handleInputChange(field.id, next);
                      }}
                      className="rounded bg-slate-800 border-slate-600 text-indigo-500"
                    />
                    {opt.label}
                  </span>
                  {opt.pricingOrScoreValue ? (
                    <span className="text-[11px] font-mono text-emerald-400">
                      +R {opt.pricingOrScoreValue}
                    </span>
                  ) : null}
                </label>
              );
            })}
          </div>
        );
      }

      case 'image_choice':
        return (
          <div className="grid grid-cols-2 gap-3">
            {(field.options || []).map((opt) => {
              const selected = val === opt.value;
              return (
                <button
                  type="button"
                  key={opt.value}
                  onClick={() => handleInputChange(field.id, opt.value)}
                  className={`p-2.5 rounded-xl border text-left transition-all cursor-pointer ${
                    selected
                      ? 'bg-indigo-600/20 border-indigo-500 text-white'
                      : 'bg-slate-950/60 border-slate-800 text-slate-300 hover:border-slate-700'
                  }`}
                >
                  <div className="h-24 rounded-lg bg-slate-900 border border-slate-800 mb-2 overflow-hidden flex items-center justify-center text-[11px] text-slate-500">
                    {opt.imageUrl ? (
                      <img src={opt.imageUrl} alt={opt.label} className="w-full h-full object-cover" />
                    ) : (
                      'Option Card'
                    )}
                  </div>
                  <div className="flex items-center justify-between text-xs font-semibold">
                    <span className="truncate">{opt.label}</span>
                    {opt.pricingOrScoreValue ? (
                      <span className="text-[10px] font-mono text-emerald-400">
                        R {opt.pricingOrScoreValue}
                      </span>
                    ) : null}
                  </div>
                </button>
              );
            })}
          </div>
        );

      case 'star_rating': {
        const max = field.maxRating || 5;
        const current = Number(val) || 0;
        return (
          <div className="flex items-center gap-2">
            {Array.from({ length: max }, (_, i) => i + 1).map((n) => (
              <button
                type="button"
                key={n}
                onClick={() => handleInputChange(field.id, n)}
                className={`p-2 rounded-xl border transition-all cursor-pointer ${
                  n <= current
                    ? 'bg-amber-500/20 border-amber-500 text-amber-400'
                    : 'bg-slate-950/70 border-slate-800 text-slate-500 hover:border-slate-700'
                }`}
              >
                <Star className="w-5 h-5 fill-current" />
              </button>
            ))}
          </div>
        );
      }

      case 'nps_scale':
        return (
          <div className="space-y-1.5">
            <div className="grid grid-cols-11 gap-1">
              {Array.from({ length: 11 }, (_, i) => i).map((n) => (
                <button
                  type="button"
                  key={n}
                  onClick={() => handleInputChange(field.id, n)}
                  className={`py-2 rounded-lg text-xs font-mono font-bold border transition-all cursor-pointer ${
                    Number(val) === n && val !== undefined && val !== ''
                      ? 'bg-indigo-600 border-indigo-400 text-white'
                      : 'bg-slate-950/70 border-slate-800 text-slate-300 hover:border-slate-600'
                  }`}
                >
                  {n}
                </button>
              ))}
            </div>
            <div className="flex justify-between text-[10px] text-slate-500">
              <span>Not at all likely</span>
              <span>Extremely likely</span>
            </div>
          </div>
        );

      case 'matrix': {
        const rows = field.matrixRows || ['Criteria 1', 'Criteria 2'];
        const cols = field.matrixColumns || ['Low', 'Medium', 'High'];
        const matrixVal: Record<string, string> = typeof val === 'object' && val ? val : {};
        return (
          <div className="overflow-x-auto border border-slate-800 rounded-xl bg-slate-950/60">
            <table className="w-full text-xs">
              <thead className="bg-slate-900/80 text-slate-400">
                <tr>
                  <th className="p-2.5 text-left font-semibold">Item</th>
                  {cols.map((c) => (
                    <th key={c} className="p-2.5 text-center font-semibold">
                      {c}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800">
                {rows.map((r) => (
                  <tr key={r}>
                    <td className="p-2.5 text-slate-200 font-medium">{r}</td>
                    {cols.map((c) => (
                      <td key={c} className="p-2.5 text-center">
                        <input
                          type="radio"
                          name={`${field.id}_${r}`}
                          checked={matrixVal[r] === c}
                          onChange={() =>
                            handleInputChange(field.id, { ...matrixVal, [r]: c })
                          }
                          className="accent-indigo-500 cursor-pointer"
                        />
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        );
      }

      case 'signature':
        return (
          <SignaturePadInput
            value={val}
            onChange={(dataUrl) => handleInputChange(field.id, dataUrl)}
          />
        );

      case 'file_upload':
        return (
          <label className="p-4 rounded-xl bg-slate-950/70 border border-dashed border-slate-700 hover:border-indigo-500/60 flex flex-col items-center justify-center gap-1.5 cursor-pointer transition-colors text-center">
            <Upload className="w-5 h-5 text-indigo-400" />
            <span className="text-xs text-slate-200 font-medium">
              {val ? `Selected: ${val}` : 'Click to choose a file'}
            </span>
            <span className="text-[10px] text-slate-500">PDF, DOCX, PNG, JPG</span>
            <input
              type="file"
              className="hidden"
              onChange={(e) => {
                const file = e.target.files?.[0];
                if (file) handleInputChange(field.id, file.name);
              }}
            />
          </label>
        );

      case 'textarea':
      case 'long_text':
        return (
          <textarea
            rows={4}
            placeholder={field.placeholder || 'Type your detailed answer...'}
            value={val || ''}
            onChange={(e) => handleInputChange(field.id, e.target.value)}
            className={inputClass}
          />
        );

      case 'date':
        return (
          <input
            type="date"
            value={val || ''}
            onChange={(e) => handleInputChange(field.id, e.target.value)}
            className={inputClass}
          />
        );

      case 'date_slot':
        if (field.schedulerHostUserId) {
          return (
            <SchedulerSlotPicker
              field={field}
              value={val}
              onChange={(iso) => handleInputChange(field.id, iso)}
            />
          );
        }
        return (
          <input
            type="datetime-local"
            value={val || ''}
            onChange={(e) => handleInputChange(field.id, e.target.value)}
            className={inputClass}
          />
        );

      default:
        return (
          <input
            type={
              field.type === 'email'
                ? 'email'
                : field.type === 'number'
                ? 'number'
                : field.type === 'phone' || field.type === 'phone_za'
                ? 'tel'
                : 'text'
            }
            placeholder={field.placeholder || 'Type your answer...'}
            value={val || ''}
            onChange={(e) => handleInputChange(field.id, e.target.value)}
            className={inputClass}
          />
        );
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen w-full bg-slate-950 flex flex-col items-center justify-center p-4">
        <Loader2 className="w-8 h-8 animate-spin text-indigo-500 mb-3" />
        <p className="text-xs text-slate-400 font-mono">Loading Interactive Web Form...</p>
      </div>
    );
  }

  if (error || !form) {
    return (
      <div className="min-h-screen w-full bg-slate-950 flex flex-col items-center justify-center p-4 text-center">
        <div className="w-12 h-12 rounded-2xl bg-rose-500/10 border border-rose-500/20 flex items-center justify-center text-rose-400 mx-auto mb-4">
          <AlertCircle className="w-6 h-6" />
        </div>
        <h2 className="text-lg font-bold text-slate-100">Web Form Unavailable</h2>
        <p className="text-xs text-slate-400 max-w-sm mt-1 mb-6">
          {error || 'The requested form could not be found or has been archived.'}
        </p>
        <button
          onClick={() => navigate('/')}
          className="px-4 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-semibold transition-colors"
        >
          Return to Platform
        </button>
      </div>
    );
  }

  return (
    <div
      className="min-h-screen w-full text-slate-100 py-10 px-4 sm:px-6 lg:px-8 flex flex-col justify-center items-center relative overflow-x-hidden selection:bg-indigo-500/30"
      style={{
        backgroundColor: '#020617',
        fontFamily: form.themeConfig?.fontFamily || undefined,
      }}
    >
      <div className="absolute top-0 left-1/2 -translate-x-1/2 w-[700px] h-[350px] bg-indigo-600/10 blur-[120px] pointer-events-none rounded-full" />

      <div className="w-full max-w-2xl relative z-10">
        {/* Brand Header */}
        <div className="flex items-center justify-center gap-2.5 mb-6">
          {form.themeConfig?.logoUrl ? (
            <img
              src={form.themeConfig.logoUrl}
              alt={form.title}
              className="h-8 object-contain"
            />
          ) : (
            <>
              <div
                className="w-8 h-8 rounded-xl flex items-center justify-center shadow-lg"
                style={{ backgroundColor: primaryColor }}
              >
                <Layers className="w-4 h-4 text-white" />
              </div>
              <span className="text-xs font-bold font-mono tracking-wider text-slate-300 uppercase">
                NU-SUITE Operations Network
              </span>
            </>
          )}
        </div>

        {/* Main Form Card */}
        <div
          className="border border-slate-800/90 rounded-2xl shadow-2xl backdrop-blur-xl p-6 sm:p-8 overflow-hidden"
          style={{ backgroundColor: bgColor }}
        >
          {submitted ? (
            <div className="py-8 text-center space-y-4 animate-in zoom-in-95 duration-200">
              <div className="w-14 h-14 rounded-full bg-emerald-500/10 border border-emerald-500/30 flex items-center justify-center text-emerald-400 mx-auto">
                <CheckCircle2 className="w-8 h-8" />
              </div>
              <h2 className="text-xl font-bold text-slate-100 tracking-tight">
                {state.matchedEnding?.title || 'Submission Received'}
              </h2>
              <p className="text-xs text-slate-300 max-w-md mx-auto leading-relaxed">
                {state.matchedEnding?.body || form.successMessage}
              </p>

              {form.calculatorConfig?.enabled && state.totalZar > 0 && (
                <div className="inline-block px-4 py-2 rounded-xl bg-emerald-500/10 border border-emerald-500/30 font-mono text-xs text-emerald-300 font-bold">
                  Confirmed Estimate: R {state.totalZar.toFixed(2)}
                </div>
              )}

              {state.matchedEnding?.triggerPeachCheckout && (
                <div className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-amber-500/10 border border-amber-500/30 text-amber-300 text-xs font-semibold">
                  <CreditCard className="w-4 h-4" />
                  <span>Peach Payments Checkout Ready</span>
                </div>
              )}

              {submissionResult?.submissionId && (
                <div className="block">
                  <span className="inline-block px-3 py-1.5 rounded-lg bg-slate-800/80 border border-slate-700 font-mono text-[11px] text-slate-400">
                    Reference:{' '}
                    <span className="text-indigo-400 font-bold">
                      {submissionResult.submissionId}
                    </span>
                  </span>
                </div>
              )}

              <div className="pt-4 flex items-center justify-center gap-3 flex-wrap">
                {(state.matchedEnding?.redirectUrl || form.redirectUrl) && (
                  <a
                    href={state.matchedEnding?.redirectUrl || form.redirectUrl}
                    className={`px-4 py-2 text-xs font-bold text-white flex items-center gap-1.5 ${buttonRadiusClass}`}
                    style={{ backgroundColor: primaryColor }}
                  >
                    Continue <ExternalLink className="w-3.5 h-3.5" />
                  </a>
                )}
                <button
                  onClick={handleReset}
                  className="px-4 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 border border-slate-700 text-xs font-semibold text-slate-200 transition-colors flex items-center gap-1.5"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  Submit Another Response
                </button>
              </div>
            </div>
          ) : (
            <form
              onSubmit={handleSubmit}
              onKeyDown={(e) => {
                if (isStepByStep && e.key === 'Enter' && (e.metaKey || e.ctrlKey)) {
                  e.preventDefault();
                  if (safeStep < state.visibleFields.length - 1) handleNextStep();
                }
              }}
              className="space-y-6"
            >
              {/* Form Header */}
              <div className="border-b border-slate-800 pb-4 flex items-start justify-between gap-3">
                <div>
                  <h1 className="text-xl font-extrabold text-slate-100 tracking-tight">
                    {form.title}
                  </h1>
                  {form.description && (
                    <p className="text-xs text-slate-400 mt-1.5 leading-relaxed">
                      {form.description}
                    </p>
                  )}
                </div>
                {form.calculatorConfig?.enabled && (
                  <span className="px-3 py-1 rounded-full bg-emerald-500/15 border border-emerald-500/30 text-emerald-300 text-xs font-mono font-bold shrink-0">
                    R {state.totalZar.toFixed(2)}
                  </span>
                )}
              </div>

              {isStepByStep ? (
                /* STEP-BY-STEP CONVERSATIONAL RENDERER */
                <div className="space-y-5">
                  <div className="space-y-1">
                    <div className="flex items-center justify-between text-[11px] font-mono text-slate-400">
                      <span>
                        Question {state.visibleFields.length ? safeStep + 1 : 0} of{' '}
                        {state.visibleFields.length}
                      </span>
                      <span>
                        {state.visibleFields.length
                          ? Math.round(((safeStep + 1) / state.visibleFields.length) * 100)
                          : 0}
                        %
                      </span>
                    </div>
                    <div className="h-1.5 w-full bg-slate-800 rounded-full overflow-hidden">
                      <div
                        className="h-full transition-all duration-300 rounded-full"
                        style={{
                          width: `${
                            state.visibleFields.length
                              ? ((safeStep + 1) / state.visibleFields.length) * 100
                              : 0
                          }%`,
                          backgroundColor: primaryColor,
                        }}
                      />
                    </div>
                  </div>

                  {activeStepField && (
                    <div
                      key={activeStepField.id}
                      className="space-y-2.5 py-2 animate-in fade-in duration-200"
                    >
                      <label className="text-sm font-bold text-slate-100 flex items-center gap-2">
                        <span className="text-xs font-mono" style={{ color: primaryColor }}>
                          {safeStep + 1} ➔
                        </span>
                        <span>
                          {activeStepField.label}
                          {state.required[activeStepField.id] && (
                            <span className="text-rose-400 ml-1">*</span>
                          )}
                        </span>
                      </label>
                      {activeStepField.description && (
                        <p className="text-xs text-slate-400">{activeStepField.description}</p>
                      )}
                      {renderFieldControl(activeStepField)}
                      {errors[activeStepField.id] && (
                        <p className="text-[11px] text-rose-400 font-medium flex items-center gap-1">
                          <AlertCircle className="w-3 h-3 shrink-0" />
                          {errors[activeStepField.id]}
                        </p>
                      )}
                    </div>
                  )}

                  {form.popiaConsentConfig?.required &&
                    safeStep === state.visibleFields.length - 1 && (
                      <div className="space-y-1">
                        <label className="p-3.5 rounded-xl bg-slate-950/70 border border-slate-800 flex items-start gap-2.5 text-xs text-slate-300 cursor-pointer">
                          <input
                            type="checkbox"
                            checked={popiaAccepted}
                            onChange={(e) => {
                              setPopiaAccepted(e.target.checked);
                              if (errors._popia) {
                                setErrors((prev) => {
                                  const next = { ...prev };
                                  delete next._popia;
                                  return next;
                                });
                              }
                            }}
                            className="mt-0.5 rounded bg-slate-800 border-slate-600 text-emerald-500"
                          />
                          <span>
                            {form.popiaConsentConfig.purposeText}{' '}
                            {form.popiaConsentConfig.privacyPolicyUrl && (
                              <a
                                href={form.popiaConsentConfig.privacyPolicyUrl}
                                target="_blank"
                                rel="noreferrer"
                                className="text-indigo-400 underline"
                              >
                                Privacy Policy
                              </a>
                            )}
                          </span>
                        </label>
                        {errors._popia && (
                          <p className="text-[11px] text-rose-400 flex items-center gap-1">
                            <AlertCircle className="w-3 h-3 shrink-0" />
                            {errors._popia}
                          </p>
                        )}
                      </div>
                    )}

                  <div className="pt-4 border-t border-slate-800 flex items-center justify-between gap-3">
                    <button
                      type="button"
                      disabled={safeStep === 0}
                      onClick={() => setCurrentStep((s) => Math.max(0, s - 1))}
                      className="px-4 py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-semibold flex items-center gap-1.5 disabled:opacity-40 cursor-pointer"
                    >
                      <ChevronLeft className="w-4 h-4" /> Back
                    </button>

                    {safeStep < state.visibleFields.length - 1 ? (
                      <button
                        type="button"
                        onClick={handleNextStep}
                        style={{ backgroundColor: primaryColor }}
                        className={`px-5 py-2.5 text-white font-bold text-xs flex items-center gap-1.5 shadow-lg cursor-pointer ${buttonRadiusClass}`}
                      >
                        Next <ChevronRight className="w-4 h-4" />
                      </button>
                    ) : (
                      <button
                        type="submit"
                        disabled={submitting}
                        style={{ backgroundColor: primaryColor }}
                        className={`px-6 py-2.5 text-white font-bold text-xs flex items-center gap-2 shadow-lg disabled:opacity-60 cursor-pointer ${buttonRadiusClass}`}
                      >
                        {submitting ? (
                          <>
                            <Loader2 className="w-4 h-4 animate-spin" />
                            <span>Submitting...</span>
                          </>
                        ) : (
                          <>
                            <span>{form.submitButtonText || 'Submit'}</span>
                            <ArrowRight className="w-4 h-4" />
                          </>
                        )}
                      </button>
                    )}
                  </div>
                </div>
              ) : (
                /* CLASSIC LIST RENDERER */
                <>
                  <div className="grid grid-cols-2 gap-4">
                    {state.visibleFields.map((field) => (
                      <div
                        key={field.id}
                        className={`${
                          field.width === 'half' ? 'col-span-2 sm:col-span-1' : 'col-span-2'
                        } space-y-1.5 animate-in fade-in duration-200`}
                      >
                        {field.type !== 'statement' && (
                          <label className="text-xs font-semibold text-slate-200 block">
                            {field.label}
                            {state.required[field.id] && (
                              <span className="text-rose-400 ml-1">*</span>
                            )}
                          </label>
                        )}
                        {field.description && field.type !== 'statement' && (
                          <p className="text-[11px] text-slate-400">{field.description}</p>
                        )}
                        {renderFieldControl(field)}
                        {field.helpText && (
                          <p className="text-[10px] text-slate-400">{field.helpText}</p>
                        )}
                        {errors[field.id] && (
                          <p className="text-[11px] text-rose-400 font-medium flex items-center gap-1">
                            <AlertCircle className="w-3 h-3 shrink-0" />
                            {errors[field.id]}
                          </p>
                        )}
                      </div>
                    ))}
                  </div>

                  {form.popiaConsentConfig?.required && (
                    <div className="space-y-1">
                      <label className="p-3.5 rounded-xl bg-slate-950/70 border border-slate-800 flex items-start gap-2.5 text-xs text-slate-300 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={popiaAccepted}
                          onChange={(e) => {
                            setPopiaAccepted(e.target.checked);
                            if (errors._popia) {
                              setErrors((prev) => {
                                const next = { ...prev };
                                delete next._popia;
                                return next;
                              });
                            }
                          }}
                          className="mt-0.5 rounded bg-slate-800 border-slate-600 text-emerald-500"
                        />
                        <span>
                          {form.popiaConsentConfig.purposeText}{' '}
                          {form.popiaConsentConfig.privacyPolicyUrl && (
                            <a
                              href={form.popiaConsentConfig.privacyPolicyUrl}
                              target="_blank"
                              rel="noreferrer"
                              className="text-indigo-400 underline"
                            >
                              Privacy Policy
                            </a>
                          )}
                        </span>
                      </label>
                      {errors._popia && (
                        <p className="text-[11px] text-rose-400 flex items-center gap-1">
                          <AlertCircle className="w-3 h-3 shrink-0" />
                          {errors._popia}
                        </p>
                      )}
                    </div>
                  )}

                  <div className="pt-4 border-t border-slate-800 space-y-3">
                    <button
                      type="submit"
                      disabled={submitting}
                      style={{ backgroundColor: primaryColor }}
                      className={`w-full py-3 text-white font-bold text-xs tracking-wide shadow-lg transition-all flex items-center justify-center gap-2 disabled:opacity-60 cursor-pointer ${buttonRadiusClass}`}
                    >
                      {submitting ? (
                        <>
                          <Loader2 className="w-4 h-4 animate-spin" />
                          <span>Submitting...</span>
                        </>
                      ) : (
                        <>
                          <span>{form.submitButtonText || 'Submit'}</span>
                          <ArrowRight className="w-4 h-4" />
                        </>
                      )}
                    </button>
                  </div>
                </>
              )}

              <div className="flex items-center justify-center gap-1.5 text-[10px] text-slate-500 font-mono">
                <ShieldCheck className="w-3.5 h-3.5 text-emerald-500/80" />
                <span>256-bit encrypted pipeline • POPIA compliant</span>
              </div>
            </form>
          )}
        </div>
      </div>
    </div>
  );
};

export default PublicWebFormPage;
