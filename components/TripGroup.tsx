// Group tab: members with Owner/Editor/Viewer roles and an invite form.
import React, { useState } from 'react';
import { Pressable, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useApp } from '../contexts/AppContext';
import type { Member, MemberRole, Trip } from '../data/types';
import { isValidEmail } from '../utils/format';
import { AvatarBadge, Card, Chip, Field, IconBtn, SectionHead, Tag, Btn, confirmAction, T } from './ui';

function RoleLegendRow({ role, text, color }: { role: string; text: string; color: string }) {
  const { c } = useApp();
  return (
    <View style={{ flexDirection: 'row', alignItems: 'flex-start', gap: 10 }}>
      <View style={{ width: 66 }}>
        <Tag label={role} color={color} />
      </View>
      <Text style={[T.small, { color: c.textSecondary, flex: 1 }]}>{text}</Text>
    </View>
  );
}

function MemberRow({
  member, isOwner, onRole, onRemove,
}: {
  member: Member;
  isOwner: boolean;
  onRole: (id: string, role: MemberRole) => void;
  onRemove: (m: Member) => void;
}) {
  const { c } = useApp();
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 10 }}>
      <AvatarBadge name={member.name || 'Traveler'} />
      <View style={{ flex: 1, minWidth: 0 }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
          <Text style={[T.bold, { color: c.text }]}>{member.name || 'Traveler'}</Text>
          <Tag label={member.status === 'Invited' ? 'Invited' : 'Active'} color={member.status === 'Invited' ? c.warning : c.success} />
        </View>
        <Text style={[T.small, { color: c.textMuted, marginTop: 1 }]} numberOfLines={1}>{member.email || 'No email'}</Text>
        {!isOwner ? (
          <View style={{ flexDirection: 'row', gap: 8, marginTop: 6 }}>
            <Chip label="Editor" active={member.role === 'Editor'} onPress={() => onRole(member.id, 'Editor')} />
            <Chip label="Viewer" active={member.role === 'Viewer'} onPress={() => onRole(member.id, 'Viewer')} />
          </View>
        ) : null}
      </View>
      {isOwner ? (
        <Tag label="Owner" color={c.accent} />
      ) : (
        <IconBtn name="person-remove-outline" label={`Remove ${member.name || 'member'}`} size={44} color={c.danger} onPress={() => onRemove(member)} />
      )}
    </View>
  );
}

export default function TripGroup({ trip, onOpenGroup, showHubLink = true }: { trip: Trip; onOpenGroup?: () => void; showHubLink?: boolean }) {
  const { c, data, addMember, updateMemberRole, removeMember } = useApp();
  const members = data.members.filter((m) => m.tripId === trip.id);
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [role, setRole] = useState<MemberRole>('Editor');
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [formError, setFormError] = useState('');
  const [notice, setNotice] = useState('');

  const invite = () => {
    const errs: Record<string, string> = {};
    const n = name.trim();
    const em = email.trim().toLowerCase();
    if (!n) errs.name = 'Enter their name.';
    if (!em) errs.email = 'Enter their email address.';
    else if (!isValidEmail(em)) errs.email = 'That email address does not look right.';
    else if (members.some((m) => (m.email || '').trim().toLowerCase() === em)) errs.email = 'This person is already on the trip.';
    setErrors(errs);
    if (Object.keys(errs).length > 0) {
      setFormError('Please fix the highlighted fields above.');
      setNotice('');
      return;
    }
    addMember(trip.id, { name: n, email: em, role });
    setName('');
    setEmail('');
    setFormError('');
    setNotice(`Invite saved for ${em} as ${role}. It is kept with this trip; sending real invitation emails is not available yet.`);
  };

  const remove = (m: Member) => {
    confirmAction('Remove member', `Remove ${m.name || 'this member'} from ${trip.name}?`, 'Remove', () => removeMember(m.id));
  };

  return (
    <View style={{ gap: 16 }}>
      <SectionHead title="Group travel" subtitle={`${members.length} ${members.length === 1 ? 'person' : 'people'} on this trip`} />

      <Card style={{ gap: 10 }}>
        <Text style={[T.h3, { color: c.text }]}>Roles</Text>
        <RoleLegendRow role="Owner" color={c.accent} text="Full control: edit the trip, manage members and delete it." />
        <RoleLegendRow role="Editor" color={c.primary} text="Can change the itinerary, budget and packing list." />
        <RoleLegendRow role="Viewer" color={c.textSecondary} text="Can look at the plan but cannot change anything." />
      </Card>

      <Card style={{ gap: 0 }}>
        <Text style={[T.h3, { color: c.text, marginBottom: 4 }]}>Members</Text>
        {members.length === 0 ? (
          <Text style={[T.body, { color: c.textSecondary }]}>No members yet.</Text>
        ) : (
          members.map((m, i) => (
            <View key={m.id} style={{ borderTopWidth: i === 0 ? 0 : 1, borderTopColor: c.divider }}>
              <MemberRow member={m} isOwner={m.role === 'Owner'} onRole={updateMemberRole} onRemove={remove} />
            </View>
          ))
        )}
      </Card>

      <Card style={{ gap: 12 }}>
        <Text style={[T.h3, { color: c.text }]}>Invite a traveller</Text>
        <Field label="Name" value={name} onChangeText={(v) => { setName(v); if (errors.name) setErrors((e) => ({ ...e, name: '' })); }} placeholder="Their name" error={errors.name} maxLength={60} />
        <Field
          label="Email"
          value={email}
          onChangeText={(v) => { setEmail(v); if (errors.email) setErrors((e) => ({ ...e, email: '' })); }}
          placeholder="name@example.com"
          autoCapitalize="none"
          keyboardType="email-address"
          error={errors.email}
          maxLength={120}
        />
        <View style={{ gap: 8 }}>
          <Text style={[T.label, { color: c.textSecondary }]}>Role</Text>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
            <Chip label="Editor" active={role === 'Editor'} onPress={() => setRole('Editor')} />
            <Chip label="Viewer" active={role === 'Viewer'} onPress={() => setRole('Viewer')} />
          </View>
        </View>
        {formError ? <Text style={[T.small, { color: c.error }]}>{formError}</Text> : null}
        {notice ? <Text style={[T.small, { color: c.success }]}>{notice}</Text> : null}
        <Text style={[T.small, { color: c.textMuted }]}>
          Invites are saved with this trip. Sending real invitation emails and letting people open the trip from their own account is not available yet.
        </Text>
        <Btn title="Send invite" icon="person-add-outline" onPress={invite} />
      </Card>

      {showHubLink && onOpenGroup ? (
        <Card padded={false}>
          <Pressable onPress={onOpenGroup} accessibilityRole="button" style={({ pressed }) => ({ flexDirection: 'row', alignItems: 'center', gap: 10, minHeight: 56, paddingHorizontal: 16, opacity: pressed ? 0.8 : 1 })}>
            <Ionicons name="people-outline" size={20} color={c.primary} />
            <Text style={[T.bold, { color: c.text, flex: 1 }]}>Open the group travel hub</Text>
            <Ionicons name="chevron-forward" size={18} color={c.textMuted} />
          </Pressable>
        </Card>
      ) : null}
    </View>
  );
}
