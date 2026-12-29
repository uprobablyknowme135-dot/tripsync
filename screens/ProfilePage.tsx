// Profile and Settings: account, password, appearance, regional options, travel preferences,
// notification controls, links to the coming tools and a plain-language privacy note.
import React, { useState } from 'react';
import { Pressable, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useApp } from '../contexts/AppContext';
import CurrencyPicker from '../components/CurrencyPicker';
import { TIME_ZONES, TRAVEL_PREFERENCES } from '../data/seed';
import type { ThemeMode } from '../data/types';
import { supabase } from '../supabase';
import AuthModal from '../components/AuthModal';
import DeleteAccountButton from '../components/DeleteAccountButton';
import { notBuilt } from '../utils/notBuilt';
import { scheduleDailyReminder, cancelReminder } from '../notifications';
import { Screen, PageTitle, Card, Field, Chip, Tag, AvatarBadge, Btn, SwitchRow, Sheet, confirmAction, T } from '../components/ui';

const THEME_OPTIONS: { value: ThemeMode; label: string; icon: string }[] = [
  { value: 'dark', label: 'Dark', icon: 'moon-outline' },
  { value: 'light', label: 'Light', icon: 'sunny-outline' },
  { value: 'system', label: 'System', icon: 'phone-portrait-outline' },
];

const LANGUAGES = [
  { code: 'en', name: 'English' },
  { code: 'es', name: 'Español' },
  { code: 'fr', name: 'Français' },
  { code: 'de', name: 'Deutsch' },
  { code: 'pt', name: 'Português' },
  { code: 'it', name: 'Italiano' },
  { code: 'tr', name: 'Türkçe' },
];

const DAILY_REMINDER_ID = 'tripsync-daily-reminder';

type NotifKey = 'invitations' | 'tripUpdates' | 'itinerary' | 'group' | 'reminders';

function LinkRow({ icon, label, onPress, soon }: { icon: string; label: string; onPress: () => void; soon?: boolean }) {
  const { c } = useApp();
  return (
    <Pressable onPress={onPress} accessibilityRole="button" style={({ pressed }) => ({ flexDirection: 'row', alignItems: 'center', gap: 10, minHeight: 52, opacity: pressed ? 0.8 : 1 })}>
      <Ionicons name={icon as any} size={19} color={c.primary} />
      <Text style={[T.bold, { color: c.text, flex: 1 }]}>{label}</Text>
      {soon ? <Tag label="Soon" color={c.secondary} /> : null}
      <Ionicons name="chevron-forward" size={18} color={c.textMuted} />
    </Pressable>
  );
}

export default function ProfilePage({ navigation }: any) {
  const { c, data, user, updatePrefs, signOut, clearLocalData } = useApp();
  const prefs = data.prefs;

  const [showAuth, setShowAuth] = useState(false);
  const [guestPrompt, setGuestPrompt] = useState(true);
  const [accountMsg, setAccountMsg] = useState('');
  const [resendBusy, setResendBusy] = useState(false);

  const [displayName, setDisplayName] = useState(prefs.displayName || 'Traveler');
  const [nameMsg, setNameMsg] = useState('');
  const [nameOk, setNameOk] = useState(false);

  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [pwMsg, setPwMsg] = useState('');
  const [pwOk, setPwOk] = useState(false);
  const [pwBusy, setPwBusy] = useState(false);

  const [reminderMsg, setReminderMsg] = useState('');
  const [tzOpen, setTzOpen] = useState(false);
  const [langOpen, setLangOpen] = useState(false);

  const verified = !!(user && user.email_confirmed_at);
  const zones = Array.from(new Set([prefs.timeZone, ...TIME_ZONES].filter(Boolean) as string[]));

  const saveName = () => {
    const n = displayName.trim();
    if (!n) {
      setNameOk(false);
      setNameMsg('Enter a display name.');
      return;
    }
    updatePrefs({ displayName: n });
    setDisplayName(n);
    setNameOk(true);
    setNameMsg('Name saved.');
  };

  const savePassword = async () => {
    if (newPassword.length < 6) {
      setPwOk(false);
      setPwMsg('Use at least 6 characters.');
      return;
    }
    if (newPassword !== confirmPassword) {
      setPwOk(false);
      setPwMsg('The two passwords do not match.');
      return;
    }
    setPwBusy(true);
    setPwMsg('');
    try {
      const { error } = await supabase.auth.updateUser({ password: newPassword });
      if (error) {
        setPwOk(false);
        setPwMsg(error.message || 'The password could not be changed.');
      } else {
        setPwOk(true);
        setPwMsg('Password updated.');
        setNewPassword('');
        setConfirmPassword('');
      }
    } catch (e) {
      setPwOk(false);
      setPwMsg('The password could not be changed right now. Please try again later.');
    }
    setPwBusy(false);
  };

  const resendVerification = async () => {
    if (!user || !user.email) return;
    setResendBusy(true);
    setAccountMsg('');
    try {
      const { error } = await supabase.auth.resend({ type: 'signup', email: user.email });
      if (error) {
        const m = String(error.message || '');
        setAccountMsg(/rate limit|too many|security purposes/i.test(m) ? 'The email limit was reached. Please try again in a few minutes.' : 'We could not send the verification email right now. Please try again later.');
      } else {
        setAccountMsg(`Verification email sent to ${user.email}. Check your inbox.`);
      }
    } catch (e) {
      setAccountMsg('We could not send the verification email right now. Please try again later.');
    }
    setResendBusy(false);
  };

  const logout = () => {
    confirmAction(
      'Log out',
      'You can sign back in any time. Your trips stay saved on this device.',
      'Log out',
      () => {
        (async () => {
          try { await signOut(); } catch (e) { /* already signed out */ }
          setAccountMsg('You are signed out. You can keep using the app as a guest.');
        })();
      },
      false,
    );
  };

  const handleDeleted = () => {
    setAccountMsg('Your account and its data were deleted. You are now in guest mode.');
  };

  const setNotif = (key: NotifKey, value: boolean) => {
    updatePrefs({ notifications: { ...prefs.notifications, [key]: value } });
  };

  const toggleDailyReminder = async (on: boolean) => {
    setReminderMsg('');
    if (!on) {
      try { await cancelReminder(DAILY_REMINDER_ID); } catch (e) { /* nothing scheduled */ }
      updatePrefs({ dailyReminder: false });
      setReminderMsg('Daily reminder turned off.');
      return;
    }
    try {
      const ok = await scheduleDailyReminder(DAILY_REMINDER_ID, 9, 0, 'TripSync', 'A quick moment to review your upcoming trips.');
      if (ok) {
        updatePrefs({ dailyReminder: true });
        setReminderMsg('Daily reminder set for 9:00 AM.');
      } else {
        updatePrefs({ dailyReminder: false });
        setReminderMsg('Notifications are turned off for this app. Allow notifications in your phone settings to get the daily reminder.');
      }
    } catch (e) {
      updatePrefs({ dailyReminder: false });
      setReminderMsg('The reminder could not be scheduled right now. Please try again.');
    }
  };

  const togglePreference = (p: string) => {
    const has = prefs.preferences.includes(p);
    updatePrefs({ preferences: has ? prefs.preferences.filter((x) => x !== p) : [...prefs.preferences, p] });
  };

  const overlay = (
    <>
      <Sheet visible={tzOpen} onClose={() => setTzOpen(false)} title="Time zone">
        {zones.map((z) => (
          <Pressable
            key={z}
            onPress={() => { updatePrefs({ timeZone: z }); setTzOpen(false); }}
            accessibilityRole="button"
            accessibilityState={{ selected: prefs.timeZone === z }}
            style={({ pressed }) => ({ flexDirection: 'row', alignItems: 'center', gap: 10, minHeight: 48, borderBottomWidth: 1, borderBottomColor: c.divider, opacity: pressed ? 0.75 : 1 })}
          >
            <Text style={[T.body, { color: prefs.timeZone === z ? c.primary : c.text, flex: 1 }]}>{z}</Text>
            {prefs.timeZone === z ? <Ionicons name="checkmark-circle" size={20} color={c.primary} /> : null}
          </Pressable>
        ))}
      </Sheet>
      <Sheet visible={langOpen} onClose={() => setLangOpen(false)} title="Language">
        {LANGUAGES.map((l) => (
          <Pressable
            key={l.code}
            onPress={() => {
              setLangOpen(false);
              if (l.code !== 'en') notBuilt(`Add ${l.name} language`);
            }}
            accessibilityRole="button"
            style={({ pressed }) => ({ flexDirection: 'row', alignItems: 'center', gap: 10, minHeight: 48, borderBottomWidth: 1, borderBottomColor: c.divider, opacity: pressed ? 0.75 : 1 })}
          >
            <Text style={[T.body, { color: l.code === 'en' ? c.primary : c.text, flex: 1 }]}>{l.name}</Text>
            {l.code === 'en' ? <Tag label="Current" color={c.accent} /> : <Tag label="Soon" color={c.secondary} />}
          </Pressable>
        ))}
        <Text style={[T.small, { color: c.textMuted }]}>The app is in English for now. More languages can be added on request.</Text>
      </Sheet>
    </>
  );

  return (
    <Screen overlay={overlay} padBottom={100}>
      <PageTitle title="Profile & Settings" subtitle="Your account, look, region and notifications." />

      {user ? (
        <Card style={{ gap: 14 }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
            <AvatarBadge name={displayName || user.email || 'Traveler'} size={56} />
            <View style={{ flex: 1, minWidth: 0 }}>
              <Text style={[T.h3, { color: c.text }]} numberOfLines={1}>{displayName || 'Traveler'}</Text>
              <Text style={[T.small, { color: c.textMuted }]} numberOfLines={1}>{user.email || 'No email'}</Text>
              <View style={{ flexDirection: 'row', marginTop: 6 }}>
                <Tag label={verified ? 'Email verified' : 'Email not verified'} color={verified ? c.success : c.warning} />
              </View>
            </View>
          </View>
          {!verified ? (
            <View style={{ gap: 8 }}>
              <Text style={[T.small, { color: c.textSecondary }]}>Verify your email address to secure your account and receive password reset emails.</Text>
              <Btn title="Resend verification email" icon="mail-outline" variant="secondary" small loading={resendBusy} onPress={resendVerification} />
            </View>
          ) : null}
          {accountMsg ? <Text style={[T.small, { color: c.textSecondary }]}>{accountMsg}</Text> : null}
          <Btn title="Log out" icon="log-out-outline" variant="secondary" small onPress={logout} />
          <DeleteAccountButton onDeleted={handleDeleted} clearLocalData={clearLocalData} />
        </Card>
      ) : (
        <Card style={{ gap: 12 }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
            <AvatarBadge name={displayName || 'Traveler'} size={56} />
            <View style={{ flex: 1, minWidth: 0 }}>
              <Text style={[T.h3, { color: c.text }]} numberOfLines={1}>{displayName || 'Traveler'}</Text>
              <Text style={[T.small, { color: c.textMuted }]}>Guest mode - not signed in</Text>
            </View>
          </View>
          {accountMsg ? <Text style={[T.small, { color: c.textSecondary }]}>{accountMsg}</Text> : null}
          {guestPrompt ? (
            <>
              <Text style={[T.small, { color: c.textSecondary }]}>Sign in or create a free account to keep your profile with you. Your trips stay saved on this device either way.</Text>
              <Btn title="Sign in or create account" icon="log-in-outline" onPress={() => setShowAuth(true)} />
              <Btn title="Continue as guest" variant="secondary" small onPress={() => setGuestPrompt(false)} />
            </>
          ) : (
            <>
              <Text style={[T.small, { color: c.textMuted }]}>You are continuing as a guest. You can sign in at any time.</Text>
              <Btn title="Sign in or create account" icon="log-in-outline" variant="secondary" small onPress={() => setShowAuth(true)} />
            </>
          )}
        </Card>
      )}

      <Card style={{ gap: 12 }}>
        <Text style={[T.h3, { color: c.text }]}>Profile</Text>
        <Field label="Display name" value={displayName} onChangeText={(v) => { setDisplayName(v); if (nameMsg) setNameMsg(''); }} placeholder="Your name" maxLength={40} />
        {nameMsg ? <Text style={[T.small, { color: nameOk ? c.success : c.error }]}>{nameMsg}</Text> : null}
        <Btn title="Save name" icon="checkmark" small onPress={saveName} style={{ alignSelf: 'flex-start' }} />
      </Card>

      <Card style={{ gap: 12 }}>
        <Text style={[T.h3, { color: c.text }]}>Password</Text>
        {user ? (
          <>
            <Field label="New password" value={newPassword} onChangeText={(v) => { setNewPassword(v); if (pwMsg) setPwMsg(''); }} placeholder="At least 6 characters" secureTextEntry autoCapitalize="none" maxLength={72} />
            <Field label="Confirm new password" value={confirmPassword} onChangeText={(v) => { setConfirmPassword(v); if (pwMsg) setPwMsg(''); }} placeholder="Repeat the new password" secureTextEntry autoCapitalize="none" maxLength={72} />
            {pwMsg ? <Text style={[T.small, { color: pwOk ? c.success : c.error }]}>{pwMsg}</Text> : null}
            <Btn title="Update password" icon="lock-closed-outline" small loading={pwBusy} onPress={savePassword} />
          </>
        ) : (
          <Text style={[T.small, { color: c.textSecondary }]}>Sign in to change your password. Forgot it? Choose "Forgot password" on the sign-in form to get a reset link by email.</Text>
        )}
      </Card>

      <Card style={{ gap: 10 }}>
        <Text style={[T.h3, { color: c.text }]}>Appearance</Text>
        <Text style={[T.small, { color: c.textMuted }]}>Dark is the default look. Choose System to follow your phone setting.</Text>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
          {THEME_OPTIONS.map((opt) => (
            <Chip key={opt.value} label={opt.label} icon={opt.icon} active={prefs.theme === opt.value} onPress={() => updatePrefs({ theme: opt.value })} />
          ))}
        </View>
      </Card>

      <Card style={{ gap: 14 }}>
        <Text style={[T.h3, { color: c.text }]}>Regional</Text>
        <View style={{ gap: 8 }}>
          <CurrencyPicker label="Default currency" value={prefs.currency || 'USD'} onChange={(code) => updatePrefs({ currency: code })} />
          <Text style={[T.small, { color: c.textMuted }]}>Used for dashboard totals. Each trip keeps its own currency. Conversions use fixed reference rates and are approximate.</Text>
        </View>
        <View style={{ borderTopWidth: 1, borderTopColor: c.divider }}>
          <LinkRow icon="time-outline" label={`Time zone: ${prefs.timeZone || 'UTC'}`} onPress={() => setTzOpen(true)} />
        </View>
        <View style={{ borderTopWidth: 1, borderTopColor: c.divider }}>
          <LinkRow icon="language-outline" label="Language: English" onPress={() => setLangOpen(true)} />
        </View>
      </Card>

      <Card style={{ gap: 10 }}>
        <Text style={[T.h3, { color: c.text }]}>Travel preferences</Text>
        <Text style={[T.small, { color: c.textMuted }]}>Pick what you enjoy so your planning notes match your style.</Text>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
          {TRAVEL_PREFERENCES.map((p) => (
            <Chip key={p} label={p} active={prefs.preferences.includes(p)} onPress={() => togglePreference(p)} />
          ))}
        </View>
      </Card>

      <Card style={{ gap: 4 }}>
        <Text style={[T.h3, { color: c.text, marginBottom: 4 }]}>Notifications</Text>
        <SwitchRow label="Invitations" sub="When someone invites you or accepts an invite" value={!!prefs.notifications.invitations} onValueChange={(v) => setNotif('invitations', v)} />
        <SwitchRow label="Trip updates" sub="Changes to trips you take part in" value={!!prefs.notifications.tripUpdates} onValueChange={(v) => setNotif('tripUpdates', v)} />
        <SwitchRow label="Itinerary changes" sub="When activities are added or changed" value={!!prefs.notifications.itinerary} onValueChange={(v) => setNotif('itinerary', v)} />
        <SwitchRow label="Group activity" sub="Members and roles on your trips" value={!!prefs.notifications.group} onValueChange={(v) => setNotif('group', v)} />
        <SwitchRow label="Reminders" sub="Trip reminders inside the app" value={!!prefs.notifications.reminders} onValueChange={(v) => setNotif('reminders', v)} />
        <View style={{ borderTopWidth: 1, borderTopColor: c.divider, marginTop: 4, paddingTop: 4 }}>
          <SwitchRow label="Daily planning reminder at 9:00" sub="A phone notification each morning to review your trips" value={!!prefs.dailyReminder} onValueChange={(v) => { void toggleDailyReminder(v); }} />
          {reminderMsg ? <Text style={[T.small, { color: c.textMuted, marginTop: 2 }]}>{reminderMsg}</Text> : null}
        </View>
        <Text style={[T.small, { color: c.textMuted, marginTop: 4 }]}>
          The switches above control in-app notifications. Invitation emails to other travellers are not sent yet; invites are saved with the trip in the app.
        </Text>
      </Card>

      <Card style={{ gap: 2 }}>
        <Text style={[T.h3, { color: c.text, marginBottom: 2 }]}>More tools</Text>
        <LinkRow icon="people-outline" label="Group travel hub" onPress={() => navigation.navigate('GroupTravel')} />
        <View style={{ borderTopWidth: 1, borderTopColor: c.divider }}><LinkRow icon="notifications-outline" label="Notification center" onPress={() => navigation.navigate('Notifications')} /></View>
        <View style={{ borderTopWidth: 1, borderTopColor: c.divider }}><LinkRow icon="stats-chart-outline" label="Budget reports" onPress={() => navigation.navigate('BudgetReports')} /></View>
        <View style={{ borderTopWidth: 1, borderTopColor: c.divider }}><LinkRow icon="map-outline" label="Trip map" onPress={() => navigation.navigate('TripMap')} /></View>
      </Card>

      <Card style={{ gap: 6 }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
          <Ionicons name="shield-checkmark-outline" size={18} color={c.primary} />
          <Text style={[T.h3, { color: c.text }]}>Privacy</Text>
        </View>
        <Text style={[T.small, { color: c.textSecondary }]}>
          Your trips, budgets, packing lists and preferences are saved on this device. When you are signed in, they also sync to your account so you can open them on your other devices. Guest data stays on this device.
        </Text>
        <Text style={[T.small, { color: c.textSecondary }]}>
          You can delete your account and its data at any time from the account card above when you are signed in.
        </Text>
      </Card>

      <AuthModal visible={showAuth} onClose={() => setShowAuth(false)} />
    </Screen>
  );
}
