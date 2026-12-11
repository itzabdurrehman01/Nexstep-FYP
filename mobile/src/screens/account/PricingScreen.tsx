/**
 * Plans — the mobile version of the website's tabs/PricingTab.jsx: plans from the server, current plan,
 * pending payment with withdraw, manual checkout (JazzCash / Easypaisa / bank with admin approval),
 * payment history and "How payment works".
 */
import React, { useCallback, useEffect, useState } from 'react';
import { View, Text, StyleSheet, ScrollView, TouchableOpacity, TextInput, ActivityIndicator, Modal, Platform, KeyboardAvoidingView } from 'react-native';
import * as Clipboard from 'expo-clipboard';
import * as ImagePicker from 'expo-image-picker';
import DateTimePicker, { DateTimePickerAndroid } from '@react-native-community/datetimepicker';
import {
  Crown, Check, AlertCircle, CheckCircle2, Copy, Smartphone, Landmark, X, Upload, Clock, Receipt, Info,
} from 'lucide-react-native';
import { useTheme } from '../../context/ThemeContext';
import { useAuth } from '../../context/AuthContext';
import { FontSize, FontWeight, Radius, Spacing, Fonts } from '../../utils/theme';
import { API_BASE_URL, apiClient, authHeader } from '../../api/client';
import { fetchPaymentAccount, submitManualPayment, withdrawManualPayment } from '../../api/features';
import { useLiveRefresh } from '../../utils/liveData';
import { phoneProblem } from '../../auth/accountRules';

const GREEN = '#0f7a58';
const rs = (n: unknown) => `Rs ${Number(n || 0).toLocaleString('en-PK')}`;
const fmtDate = (v?: string | null) => (v ? new Date(v).toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' }) : '');
const fmtDateTime = (d: Date) => d.toLocaleString(undefined, { day: 'numeric', month: 'short', year: 'numeric', hour: 'numeric', minute: '2-digit' });
const PERIOD: Record<string, string> = { MONTHLY: '/ month', QUARTERLY: '/ 3 months', ANNUAL: '/ year', LIFETIME: 'once' };
const STATUS: Record<string, { label: string; bg: string; fg: string }> = {
  COMPLETED: { label: 'Approved', bg: 'rgba(16,185,129,0.12)', fg: '#0d6349' },
  PROCESSING: { label: 'Waiting for approval', bg: 'rgba(245,158,11,0.14)', fg: '#a96c15' },
  PENDING: { label: 'Started', bg: 'rgba(100,116,139,0.14)', fg: '#475569' },
  FAILED: { label: 'Not approved', bg: 'rgba(239,68,68,0.12)', fg: '#7f3829' },
  CANCELLED: { label: 'Withdrawn', bg: 'rgba(100,116,139,0.14)', fg: '#475569' },
  REFUNDED: { label: 'Refunded', bg: 'rgba(100,116,139,0.14)', fg: '#475569' },
};
const METHOD_ICON: Record<string, any> = { JAZZCASH: Smartphone, EASYPAISA: Smartphone, BANK_TRANSFER: Landmark };
const METHOD_LABEL: Record<string, string> = { JAZZCASH: 'JazzCash', EASYPAISA: 'Easypaisa', BANK_TRANSFER: 'Bank transfer', CARD: 'Card' };
const errMsg = (e: any) => e?.response?.data?.error || e?.message || 'Something went wrong.';

type Plan = { id: string; slug: string; name: string; price_pkr: number; billing_period: string; description?: string; features?: string[] };
type Method = { method: string; label: string; accountTitle?: string; accountNumber?: string; bankName?: string; iban?: string };

export function PricingScreen() {
  const { colors: c } = useTheme();
  const { user } = useAuth();
  const [plans, setPlans] = useState<Plan[] | null>(null);
  const [me, setMe] = useState<any>(null);
  const [methods, setMethods] = useState<Method[]>([]);
  const [instructions, setInstructions] = useState('');
  const [history, setHistory] = useState<any[]>([]);
  const [checkoutPlan, setCheckoutPlan] = useState<Plan | null>(null);
  const [notice, setNotice] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const loadAccount = useCallback(async () => {
    try {
      const [acc, mm] = await Promise.all([fetchPaymentAccount(), apiClient.get('/api/payments/manual-methods')]);
      setMe(acc.me); setMethods(acc.methods); setHistory(acc.history); setInstructions(mm.data?.instructions || '');
    } catch (e) { setError(errMsg(e)); }
  }, []);

  useEffect(() => {
    apiClient.get('/api/payments/plans')
      .then(({ data }) => setPlans(Array.isArray(data?.data) ? data.data : []))
      .catch((e) => { setError(errMsg(e)); setPlans([]); });
  }, []);
  useEffect(() => { void loadAccount(); }, [loadAccount]);
  useLiveRefresh(loadAccount);

  const premium = me?.tier === 'premium';
  const pending = me?.pending;
  const sub = me?.subscription || null;
  const daysLeft = me?.expiresAt ? Math.max(0, Math.ceil((new Date(me.expiresAt).getTime() - Date.now()) / 86_400_000)) : null;
  const monthly = plans?.find((p) => p.slug === 'premium');

  const withdraw = async () => {
    setBusy(true);
    try { await withdrawManualPayment(pending.id); setNotice('Your payment submission was withdrawn.'); await loadAccount(); }
    catch (e) { setError(errMsg(e)); } finally { setBusy(false); }
  };

  const card = [styles.card, { backgroundColor: c.surface, borderColor: c.border }];

  return (
    <ScrollView style={{ flex: 1, backgroundColor: c.bg }} contentContainerStyle={styles.content}>
      <View style={{ gap: 4 }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
          <Crown size={24} color={GREEN} />
          <Text style={{ color: c.text, fontFamily: Fonts.display, fontSize: FontSize['2xl'], fontWeight: FontWeight.bold }}>Plans</Text>
        </View>
        <Text style={{ color: c.muted, fontSize: FontSize.sm, lineHeight: 20 }}>Start free. Upgrade to Premium for every career match, full skill plans, mentor-reviewed mock interviews and more AI each day.</Text>
      </View>

      {!!notice && <View style={[styles.banner, styles.bannerOk]}><CheckCircle2 size={16} color="#0d6349" /><Text style={{ color: '#0d6349', flex: 1, fontSize: FontSize.sm }}>{notice}</Text></View>}
      {!!error && <View style={[styles.banner, styles.bannerErr]} accessibilityRole="alert"><AlertCircle size={16} color="#7f3829" /><Text style={{ color: '#7f3829', flex: 1, fontSize: FontSize.sm }}>{error}</Text></View>}

      {me && premium && (
        <View style={[card, { borderColor: 'rgba(245,158,11,0.55)', backgroundColor: 'rgba(245,158,11,0.07)', gap: Spacing.md }]} accessibilityLabel="Your subscription">
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: Spacing.md }}>
            <View style={[styles.crownBox, { backgroundColor: 'rgba(245,158,11,0.18)' }]}><Crown size={20} color="#a96c15" /></View>
            <View style={{ flex: 1 }}>
              <Text style={{ color: '#a96c15', fontSize: FontSize.xs, fontWeight: FontWeight.bold, letterSpacing: 0.5 }}>YOUR SUBSCRIPTION</Text>
              <Text style={{ color: c.text, fontWeight: FontWeight.bold, fontSize: FontSize.base }}>{me.planName}</Text>
            </View>
            <View style={styles.activePill}><CheckCircle2 size={13} color="#0d6349" /><Text style={{ color: '#0d6349', fontSize: FontSize.xs, fontWeight: FontWeight.bold }}>Active</Text></View>
          </View>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', rowGap: Spacing.sm }}>
            {([
              ['Started', fmtDate(sub?.startedAt)],
              ['Valid until', fmtDate(me.expiresAt)],
              ['Days left', daysLeft != null ? `${daysLeft} day${daysLeft === 1 ? '' : 's'}` : ''],
              ['Amount paid', sub?.amountPkr != null ? rs(sub.amountPkr) : ''],
              ['Paid with', METHOD_LABEL[sub?.provider] || sub?.provider || ''],
              ['Approved on', fmtDate(sub?.approvedAt || sub?.paidAt)],
            ] as [string, string][]).filter(([, v]) => v).map(([k, v]) => (
              <View key={k} style={{ width: '50%', gap: 1 }}>
                <Text style={{ color: c.muted, fontSize: FontSize.xs }}>{k}</Text>
                <Text style={{ color: c.text, fontSize: FontSize.sm, fontWeight: FontWeight.semibold }}>{v}</Text>
              </View>
            ))}
          </View>
          {!!sub?.transactionId && (
            <View style={{ gap: 1 }}>
              <Text style={{ color: c.muted, fontSize: FontSize.xs }}>Transaction ID</Text>
              <Text style={{ color: c.text, fontSize: FontSize.sm, fontWeight: FontWeight.semibold, fontFamily: Platform.OS === 'ios' ? 'Menlo' : 'monospace' }}>{sub.transactionId}</Text>
            </View>
          )}
          {!!me.aiUsage && <Text style={{ color: c.text, fontSize: FontSize.sm }}>AI requests today: <Text style={{ fontWeight: FontWeight.bold }}>{me.aiUsage.used}</Text> of {me.aiUsage.limit} used</Text>}
          <Text style={{ color: c.muted, fontSize: FontSize.xs }}>All Premium features are unlocked. Paying again before it ends adds time to your plan.</Text>
        </View>
      )}

      {me && !premium && (
        <View style={[card, { flexDirection: 'row', alignItems: 'center', gap: Spacing.md }]}>
          <View style={[styles.crownBox, { backgroundColor: c.surface2 }]}><Crown size={20} color={c.muted} /></View>
          <View style={{ flex: 1 }}>
            <Text style={{ color: c.text, fontWeight: FontWeight.bold, fontSize: FontSize.base }}>Free plan</Text>
            <Text style={{ color: c.muted, fontSize: FontSize.sm }}>You are on the Free plan.{me.aiUsage ? ` AI requests today: ${me.aiUsage.used} of ${me.aiUsage.limit} used.` : ''}</Text>
          </View>
        </View>
      )}

      {pending && (
        <View style={[card, { borderColor: 'rgba(245,158,11,0.5)', backgroundColor: 'rgba(245,158,11,0.06)', gap: 6 }]}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}><Clock size={16} color="#a96c15" /><Text style={{ color: '#a96c15', fontWeight: FontWeight.bold }}>Payment waiting for approval</Text></View>
          <Text style={{ color: c.text, fontSize: FontSize.sm }}>{pending.plan_name} · {rs(pending.amount_pkr)} · {METHOD_LABEL[pending.provider] || pending.provider} · TID {pending.manual_details?.transactionId} · sent {fmtDate(pending.initiated_at)}</Text>
          <Text style={{ color: c.muted, fontSize: FontSize.xs }}>You will get a notification when an admin approves it.</Text>
          <TouchableOpacity onPress={withdraw} disabled={busy} style={[styles.btnGhost, { borderColor: c.border, alignSelf: 'flex-start' }]}>
            {busy && <ActivityIndicator size="small" color={c.text} />}
            <Text style={{ color: c.text, fontWeight: FontWeight.medium, fontSize: FontSize.sm }}>Withdraw submission</Text>
          </TouchableOpacity>
        </View>
      )}

      {!plans ? <ActivityIndicator color={GREEN} style={{ marginVertical: Spacing.xl }} /> : plans.map((p) => {
        const paid = Number(p.price_pkr) > 0;
        const saving = p.billing_period === 'ANNUAL' && monthly ? monthly.price_pkr * 12 - p.price_pkr : 0;
        const current = premium ? p.slug === me?.planSlug : !paid;
        const mine = current && paid;
        const highlight = premium ? mine : p.slug === 'premium';
        const choose = () => { setNotice(''); setError(''); setCheckoutPlan(p); };
        const blocked = !!pending || methods.length === 0;
        return (
          <View key={p.id} style={[card, { gap: Spacing.sm }, highlight && { borderColor: mine ? '#e3a03a' : '#179068', borderWidth: 2 }]}>
            <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
              <Text style={{ color: c.text, fontSize: FontSize.lg, fontWeight: FontWeight.bold, flex: 1 }}>{p.name}</Text>
              {mine
                ? <View style={[styles.saveBadge, { backgroundColor: '#f8e9c9', flexDirection: 'row', alignItems: 'center', gap: 4 }]}><Crown size={11} color="#855413" /><Text style={{ color: '#855413', fontSize: 11, fontWeight: FontWeight.bold }}>Your plan</Text></View>
                : saving > 0 && <View style={styles.saveBadge}><Text style={{ color: '#0d6349', fontSize: 11, fontWeight: FontWeight.bold }}>Save {rs(saving)}</Text></View>}
            </View>
            <Text><Text style={{ color: c.text, fontFamily: Fonts.display, fontSize: FontSize['3xl'], fontWeight: FontWeight.bold }}>{paid ? rs(p.price_pkr) : 'Free'}</Text>{paid && <Text style={{ color: c.muted, fontSize: FontSize.sm }}> {PERIOD[p.billing_period] || ''}</Text>}</Text>
            {!!p.description && <Text style={{ color: c.muted, fontSize: FontSize.sm }}>{p.description}</Text>}
            <View style={{ gap: 6, marginVertical: 4 }}>
              {(p.features || []).map((f) => (
                <View key={f} style={{ flexDirection: 'row', gap: 8, alignItems: 'flex-start' }}><Check size={16} color={mine ? '#e3a03a' : GREEN} style={{ marginTop: 2 }} /><Text style={{ color: c.text, fontSize: FontSize.sm, flex: 1 }}>{f}</Text></View>
              ))}
            </View>
            {!paid ? (
              <Text style={{ color: c.muted, fontSize: FontSize.sm, textAlign: 'center', paddingVertical: 8 }}>{premium ? 'Basic plan' : 'Your current plan'}</Text>
            ) : mine ? (
              <View style={{ gap: 6 }}>
                <View style={[styles.activePill, { alignSelf: 'stretch', justifyContent: 'center', paddingVertical: 10 }]}>
                  <CheckCircle2 size={15} color="#0d6349" />
                  <Text style={{ color: '#0d6349', fontSize: FontSize.sm, fontWeight: FontWeight.bold }}>Active{me?.expiresAt ? ` until ${fmtDate(me.expiresAt)}` : ''}</Text>
                </View>
                <TouchableOpacity onPress={choose} disabled={blocked} style={[styles.btnGhost, { borderColor: c.border, justifyContent: 'center' }, blocked && { opacity: 0.5 }]} accessibilityRole="button">
                  <Text style={{ color: c.text, fontWeight: FontWeight.medium, fontSize: FontSize.sm }}>Extend this plan</Text>
                </TouchableOpacity>
              </View>
            ) : (
              <TouchableOpacity onPress={choose} disabled={blocked}
                style={[styles.btnPrimary, blocked && { opacity: 0.5 }]} accessibilityRole="button">
                <Crown size={16} color="#fff" /><Text style={styles.btnPrimaryText}>{premium ? 'Add time with this plan' : 'Get Premium'}</Text>
              </TouchableOpacity>
            )}
          </View>
        );
      })}

      {me && methods.length === 0 && (
        <View style={{ flexDirection: 'row', gap: 8, alignItems: 'flex-start' }}><Info size={16} color={c.muted} style={{ marginTop: 2 }} /><Text style={{ color: c.muted, fontSize: FontSize.sm, flex: 1 }}>Online payment is not open yet — the admin has not added payment accounts.</Text></View>
      )}

      {history.length > 0 && (
        <View style={[card, { gap: Spacing.sm }]}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}><Receipt size={18} color={GREEN} /><Text style={{ color: c.text, fontWeight: FontWeight.bold, fontSize: FontSize.base }}>Payment history</Text></View>
          {history.map((h) => {
            const st = STATUS[h.status] || STATUS.PENDING;
            return (
              <View key={h.id} style={[styles.histRow, { borderColor: c.border }]}>
                <View style={{ flexDirection: 'row', justifyContent: 'space-between', gap: 8 }}>
                  <Text style={{ color: c.text, fontWeight: FontWeight.bold, fontSize: FontSize.sm, flex: 1 }}>{h.plan_name} · {rs(h.amount_pkr)}</Text>
                  <View style={[styles.statusPill, { backgroundColor: st.bg }]}><Text style={{ color: st.fg, fontSize: 11, fontWeight: FontWeight.bold }}>{st.label}</Text></View>
                </View>
                <Text style={{ color: c.muted, fontSize: FontSize.xs }}>{fmtDate(h.initiated_at)} · {METHOD_LABEL[h.provider] || h.provider} · TID {h.manual_details?.transactionId || h.provider_txn_id || '—'}</Text>
                {h.status === 'FAILED' && !!h.failure_reason && <Text style={{ color: '#7f3829', fontSize: FontSize.xs }}>{h.failure_reason}</Text>}
              </View>
            );
          })}
        </View>
      )}

      <View style={[card, { gap: Spacing.sm }]}>
        <Text style={{ color: c.text, fontWeight: FontWeight.bold, fontSize: FontSize.base }}>How payment works</Text>
        {[
          'Choose a Premium plan and a payment method (JazzCash, Easypaisa or bank transfer).',
          'Send the exact amount to the account shown, from your own app or a shop.',
          'Enter the transaction ID from your SMS or receipt and attach the payment slip. Premium unlocks once an admin approves it.',
          'An admin verifies it, usually within 24 hours, and Premium switches on. If something does not match, you get the reason and can submit again.',
        ].map((s, i) => <Text key={i} style={{ color: c.muted, fontSize: FontSize.sm, lineHeight: 20 }}>{i + 1}. {s}</Text>)}
      </View>

      {checkoutPlan && (
        <Checkout plan={checkoutPlan} methods={methods} instructions={instructions} email={user?.email}
          onClose={() => setCheckoutPlan(null)}
          onDone={() => { setCheckoutPlan(null); setNotice('Payment submitted. An admin will verify it, usually within 24 hours — you will get a notification.'); void loadAccount(); }} />
      )}
    </ScrollView>
  );
}

function CopyRow({ label, value }: { label: string; value?: string }) {
  const { colors: c } = useTheme();
  const [copied, setCopied] = useState(false);
  if (!value) return null;
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
      <View style={{ flex: 1 }}>
        <Text style={{ color: c.muted, fontSize: 11 }}>{label}</Text>
        <Text style={{ color: c.text, fontSize: FontSize.sm, fontWeight: FontWeight.bold }} selectable>{value}</Text>
      </View>
      <TouchableOpacity onPress={() => { void Clipboard.setStringAsync(value).then(() => { setCopied(true); setTimeout(() => setCopied(false), 1500); }); }}
        style={[styles.copyBtn, { borderColor: c.border }]} accessibilityLabel={`Copy ${label}`}>
        {copied ? <Check size={13} color={GREEN} /> : <Copy size={13} color={c.text} />}
        <Text style={{ color: c.text, fontSize: 12 }}>{copied ? 'Copied' : 'Copy'}</Text>
      </TouchableOpacity>
    </View>
  );
}

function Label({ text }: { text: string }) {
  const { colors: c } = useTheme();
  return <Text style={{ color: c.muted, fontSize: 12, fontWeight: FontWeight.medium }}>{text}</Text>;
}

type ReceiptFile = { uri: string; mimeType: string; name: string; size?: number };

function Checkout({ plan, methods, instructions, email, onClose, onDone }: { plan: Plan; methods: Method[]; instructions: string; email?: string; onClose: () => void; onDone: () => void }) {
  const { colors: c } = useTheme();
  const [method, setMethod] = useState(methods[0]?.method || '');
  const [form, setForm] = useState({ transactionId: '', senderName: '', senderAccount: '', note: '' });
  const [paidAt, setPaidAt] = useState(new Date());
  const [iosPicker, setIosPicker] = useState(false);
  const [file, setFile] = useState<ReceiptFile | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const m = methods.find((x) => x.method === method);
  const set = (k: keyof typeof form, v: string) => setForm((f) => ({ ...f, [k]: v }));
  const input = [styles.input, { color: c.text, borderColor: c.border, backgroundColor: c.bg }];

  const pickPaidAt = () => {
    if (Platform.OS !== 'android') { setIosPicker(true); return; }
    DateTimePickerAndroid.open({
      value: paidAt, mode: 'date', maximumDate: new Date(),
      onChange: (ev, date) => {
        if (ev.type !== 'set' || !date) return;
        DateTimePickerAndroid.open({
          value: paidAt, mode: 'time',
          onChange: (ev2, time) => {
            if (ev2.type !== 'set' || !time) return;
            const d = new Date(date);
            d.setHours(time.getHours(), time.getMinutes(), 0, 0);
            setPaidAt(d);
          },
        });
      },
    });
  };

  const pickFile = async () => {
    const res = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], quality: 0.8 });
    if (res.canceled || !res.assets?.[0]) return;
    const a = res.assets[0];
    setFile({ uri: a.uri, mimeType: a.mimeType || 'image/jpeg', name: a.fileName || 'receipt.jpg', size: a.fileSize });
  };

  const submit = async () => {
    setError('');
    if (!form.transactionId.trim() || !form.senderName.trim() || !form.senderAccount.trim()) { setError('Fill in the transaction ID, the account name and the account number.'); return; }
    if (method !== 'BANK_TRANSFER') { const phoneErr = phoneProblem(form.senderAccount); if (phoneErr) { setError(`Your ${METHOD_LABEL[method] || 'mobile'} number: ${phoneErr}`); return; } }
    if (paidAt.getTime() > Date.now() + 60_000) { setError('The payment time cannot be in the future.'); return; }
    if (!file) { setError('Attach the payment slip (a screenshot or photo of the receipt) so the admin can check it.'); return; }
    if (file.size && file.size > 3 * 1024 * 1024) { setError('The payment slip must be 3 MB or smaller.'); return; }
    setBusy(true);
    try {
      const res: any = await submitManualPayment({ ...form, planSlug: plan.slug, method, paidAt: paidAt.toISOString() });
      let uploaded = false;
      if (res?.id) {
        const blob = await (await fetch(file.uri)).blob();
        const up = await fetch(`${API_BASE_URL}/api/payments/manual/${res.id}/receipt`, { method: 'PUT', headers: { 'Content-Type': file.mimeType, 'ngrok-skip-browser-warning': 'true', ...(await authHeader()) }, body: blob }).catch(() => null);
        uploaded = Boolean(up?.ok);
      }
      if (!uploaded) {
        setError('Your details were sent, but the payment slip did not upload. Withdraw this submission on the Pricing page and send it again with a smaller image (PNG or JPG, up to 3 MB).');
        return;
      }
      onDone();
    } catch (e) { setError(errMsg(e)); } finally { setBusy(false); }
  };


  return (
    <Modal visible animationType="slide" transparent onRequestClose={onClose}>
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={styles.overlay}>
        <View style={[styles.sheet, { backgroundColor: c.surface }]} accessibilityLabel={`Pay for ${plan.name}`}>
          <ScrollView contentContainerStyle={{ gap: Spacing.md, paddingBottom: Spacing.lg }} keyboardShouldPersistTaps="handled">
            <View style={{ flexDirection: 'row', alignItems: 'flex-start', justifyContent: 'space-between' }}>
              <View>
                <Text style={{ color: c.text, fontWeight: FontWeight.bold, fontSize: FontSize.lg }}>{plan.name}</Text>
                <Text style={{ color: c.muted, fontSize: FontSize.sm }}>{rs(plan.price_pkr)} {PERIOD[plan.billing_period] || ''}</Text>
              </View>
              <TouchableOpacity onPress={onClose} accessibilityLabel="Close" style={{ padding: 4 }}><X size={20} color={c.text} /></TouchableOpacity>
            </View>

            <Text style={styles.step}>1. Choose how you will pay</Text>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
              {methods.map((x) => {
                const I = METHOD_ICON[x.method] || Smartphone;
                const on = method === x.method;
                return (
                  <TouchableOpacity key={x.method} onPress={() => setMethod(x.method)} accessibilityState={{ selected: on }}
                    style={[styles.methodBtn, { borderColor: on ? '#179068' : c.border, backgroundColor: on ? 'rgba(16,185,129,0.1)' : 'transparent' }]}>
                    <I size={16} color={on ? GREEN : c.text} /><Text style={{ color: on ? GREEN : c.text, fontSize: FontSize.sm, fontWeight: FontWeight.medium }}>{x.label}</Text>
                  </TouchableOpacity>
                );
              })}
            </View>

            {m && (
              <View style={{ gap: 8 }}>
                <Text style={styles.step}>2. Send {rs(plan.price_pkr)} to</Text>
                <View style={[styles.payBox, { borderColor: c.border, backgroundColor: c.surface2 }]}>
                  {!!m.bankName && <CopyRow label="Bank" value={m.bankName} />}
                  <CopyRow label="Account title" value={m.accountTitle} />
                  <CopyRow label={m.method === 'BANK_TRANSFER' ? 'Account number' : `${m.label} number`} value={m.accountNumber} />
                  {!!m.iban && <CopyRow label="IBAN" value={m.iban} />}
                  <CopyRow label="Amount" value={String(plan.price_pkr)} />
                </View>
                <Text style={{ color: c.muted, fontSize: FontSize.xs }}>If the app lets you add a message, write your NexStep email{email ? ` (${email})` : ''} so we can match the payment faster.</Text>
                {!!instructions && <Text style={{ color: c.muted, fontSize: FontSize.xs }}>{instructions}</Text>}
              </View>
            )}

            <Text style={styles.step}>3. Enter your payment details</Text>
            <Label text="Transaction ID (TID)" />
            <TextInput value={form.transactionId} onChangeText={(v) => set('transactionId', v)} maxLength={40} placeholder="e.g. 0123456789 (from your SMS or receipt)" placeholderTextColor={c.muted} style={input} accessibilityLabel="Transaction ID (TID)" />
            <Label text="Paid from (account name)" />
            <TextInput value={form.senderName} onChangeText={(v) => set('senderName', v)} maxLength={120} placeholder="e.g. Muhammad Ali" placeholderTextColor={c.muted} style={input} accessibilityLabel="Paid from (account name)" />
            <Label text={method === 'BANK_TRANSFER' ? 'Your account (last 4 digits)' : 'Your mobile account number'} />
            <TextInput value={form.senderAccount} onChangeText={(v) => set('senderAccount', v)} maxLength={40} keyboardType={method === 'BANK_TRANSFER' ? 'default' : 'phone-pad'}
              placeholder={method === 'BANK_TRANSFER' ? 'e.g. 4521' : 'e.g. 0300 1234567'} placeholderTextColor={c.muted} style={input} />
            <Label text="When did you pay?" />
            <TouchableOpacity onPress={pickPaidAt} style={[input, { justifyContent: 'center' }]} accessibilityRole="button" accessibilityLabel="When did you pay?">
              <Text style={{ color: c.text, fontSize: FontSize.sm }}>{fmtDateTime(paidAt)}</Text>
            </TouchableOpacity>
            {iosPicker && <DateTimePicker value={paidAt} mode="datetime" maximumDate={new Date()} onChange={(_, d) => { if (d) setPaidAt(d); }} />}
            <Label text="Payment slip (screenshot or photo of the receipt) — required" />
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
              <TouchableOpacity onPress={pickFile} style={[styles.btnGhost, { borderColor: c.border }]}><Upload size={15} color={c.text} /><Text style={{ color: c.text, fontSize: FontSize.sm }}>{file ? 'Change file' : 'Choose image'}</Text></TouchableOpacity>
              {file && <Text style={{ color: c.muted, fontSize: FontSize.xs, flex: 1 }} numberOfLines={1}>{file.name}</Text>}
            </View>
            <Label text="Note for the admin (optional)" />
            <TextInput value={form.note} onChangeText={(v) => set('note', v)} maxLength={500} placeholder="e.g. Paid from my father's JazzCash account" placeholderTextColor={c.muted} style={input} />
            {!!error && <View style={{ flexDirection: 'row', gap: 6, alignItems: 'center' }} accessibilityRole="alert"><AlertCircle size={15} color="#7f3829" /><Text style={{ color: '#7f3829', fontSize: FontSize.sm, flex: 1 }}>{error}</Text></View>}
            <View style={{ flexDirection: 'row', gap: 8 }}>
              <TouchableOpacity onPress={submit} disabled={busy || !method} style={[styles.btnPrimary, { flex: 1 }, (busy || !method) && { opacity: 0.5 }]}>
                {busy ? <ActivityIndicator size="small" color="#fff" /> : <CheckCircle2 size={16} color="#fff" />}
                <Text style={styles.btnPrimaryText}>Submit payment</Text>
              </TouchableOpacity>
              <TouchableOpacity onPress={onClose} style={[styles.btnGhost, { borderColor: c.border }]}><Text style={{ color: c.text, fontSize: FontSize.sm, fontWeight: FontWeight.medium }}>Cancel</Text></TouchableOpacity>
            </View>
            <Text style={{ color: c.muted, fontSize: FontSize.xs }}>An admin checks the payment, usually within 24 hours. Premium switches on as soon as it is approved and you get a notification.</Text>
          </ScrollView>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  activePill: { flexDirection: 'row', alignItems: 'center', gap: 4, paddingHorizontal: 10, paddingVertical: 4, borderRadius: 999, backgroundColor: 'rgba(16,185,129,0.14)' },
  content: { padding: Spacing.lg, paddingBottom: 60, gap: Spacing.lg },
  card: { borderRadius: Radius['2xl'], borderWidth: 1, padding: Spacing.lg },
  banner: { flexDirection: 'row', alignItems: 'center', gap: 8, padding: Spacing.md, borderRadius: Radius.lg, borderWidth: 1 },
  bannerOk: { backgroundColor: 'rgba(16,185,129,0.08)', borderColor: 'rgba(16,185,129,0.3)' },
  bannerErr: { backgroundColor: 'rgba(239,68,68,0.08)', borderColor: 'rgba(239,68,68,0.3)' },
  crownBox: { width: 40, height: 40, borderRadius: Radius.lg, alignItems: 'center', justifyContent: 'center' },
  saveBadge: { backgroundColor: 'rgba(16,185,129,0.12)', paddingHorizontal: 8, paddingVertical: 3, borderRadius: 999 },
  btnPrimary: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, height: 44, borderRadius: Radius.xl, backgroundColor: GREEN, paddingHorizontal: Spacing.lg },
  btnPrimaryText: { color: '#fff', fontWeight: FontWeight.medium, fontSize: FontSize.sm },
  btnGhost: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, height: 40, borderRadius: Radius.xl, borderWidth: 1, paddingHorizontal: Spacing.md },
  histRow: { borderTopWidth: 1, paddingTop: Spacing.sm, gap: 3 },
  statusPill: { paddingHorizontal: 8, paddingVertical: 2, borderRadius: 999, alignSelf: 'flex-start' },
  overlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.6)', justifyContent: 'flex-end' },
  sheet: { maxHeight: '92%', borderTopLeftRadius: Radius['2xl'], borderTopRightRadius: Radius['2xl'], padding: Spacing.lg },
  step: { color: '#5d6a63', fontSize: 11, fontWeight: FontWeight.bold, textTransform: 'uppercase', letterSpacing: 0.6 },
  payBox: { borderWidth: 1, borderRadius: Radius.xl, padding: Spacing.md, gap: 10 },
  input: { borderWidth: 1, borderRadius: Radius.lg, paddingHorizontal: Spacing.md, minHeight: 44, fontSize: FontSize.sm },
  methodBtn: { flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: 12, height: 40, borderRadius: Radius.xl, borderWidth: 1 },
  copyBtn: { flexDirection: 'row', alignItems: 'center', gap: 4, paddingHorizontal: 8, paddingVertical: 5, borderRadius: Radius.md, borderWidth: 1 },
});
