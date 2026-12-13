import React, { useCallback, useState } from 'react';
import { ActivityIndicator, Alert as NativeAlert, Linking, Pressable, RefreshControl, StyleSheet, TextInput, View } from 'react-native';
import { useFocusEffect } from 'expo-router';
import { ContactRound, Mail, Pencil, Phone, Plus, Search, Trash2, UserRound, UsersRound, X } from 'lucide-react-native';
import { AppText, Button, Card, ErrorText, Input, Screen } from '../../src/components/ui';
import { directoryApi, familyApi } from '../../src/api/endpoints';
import { DirectoryContact } from '../../src/types';
import { useAppearance } from '../../src/context/AppearanceContext';
import { useAccessibility } from '../../src/context/AccessibilityContext';
import { font, radius, spacing } from '../../src/theme';
import { getErrorMessage } from '../../src/utils/errorMessage';

export default function SeniorDirectory(): React.JSX.Element {
    const { colors } = useAppearance();
    const [contacts, setContacts] = useState<DirectoryContact[] | null>(null);
    const [error, setError] = useState<string | null>(null);
    const [refreshing, setRefreshing] = useState(false);
    const [showForm, setShowForm] = useState(false);
    const [search, setSearch] = useState('');
    const [editingContactId, setEditingContactId] = useState<string | null>(null);
    const [fullName, setFullName] = useState('');
    const [phone, setPhone] = useState('');
    const [email, setEmail] = useState('');
    const [formError, setFormError] = useState<string | null>(null);
    const [saving, setSaving] = useState(false);
    const [deletingContactId, setDeletingContactId] = useState<string | null>(null);

    const filteredContacts = filterContacts(contacts ?? [], search)
        .sort((left, right) => left.fullName.localeCompare(right.fullName, 'fr-FR'));
    const familyContacts = filteredContacts.filter((contact) => contact.source === 'family');
    const personalContacts = filteredContacts.filter((contact) => contact.source === 'personal');
    const countLabel = getContactCountLabel(contacts, filteredContacts.length, search);

    const load = useCallback(async () => {
        try {
            setContacts(await directoryApi.listContacts());
            setError(null);
        } catch (error: unknown) {
            setError(getErrorMessage(error));
        }
    }, []);

    const refresh = async () => {
        setRefreshing(true);
        try {
            await load();
        } finally {
            setRefreshing(false);
        }
    };

    useFocusEffect(useCallback(() => { void load(); }, [load]));

    const openContact = async (url: string) => {
        try {
            await Linking.openURL(url);
        } catch {
            NativeAlert.alert('Action indisponible', 'Aucune application compatible n’est disponible sur cet appareil.');
        }
    };

    const resetForm = () => {
        setEditingContactId(null);
        setFullName('');
        setPhone('');
        setEmail('');
        setFormError(null);
        setShowForm(false);
    };

    const toggleForm = () => {
        if (showForm) {
            resetForm();
            return;
        }
        setEditingContactId(null);
        setFormError(null);
        setShowForm(true);
    };

    const startEditing = (contact: DirectoryContact) => {
        setEditingContactId(contact.id);
        setFullName(contact.fullName);
        setPhone(contact.phone ?? '');
        setEmail(contact.email ?? '');
        setFormError(null);
        setShowForm(true);
    };

    const saveContact = async () => {
        setSaving(true);
        setFormError(null);
        try {
            const data = { fullName: fullName.trim(), phone: phone.trim() };
            if (editingContactId) {
                await directoryApi.updateContact(editingContactId, { ...data, email: email.trim() || null });
            } else {
                await directoryApi.createContact({ ...data, ...(email.trim() ? { email: email.trim() } : {}) });
            }
            resetForm();
            await load();
        } catch (error: unknown) {
            setFormError(getErrorMessage(error));
        } finally {
            setSaving(false);
        }
    };

    const removeContact = async (contact: DirectoryContact) => {
        setDeletingContactId(contact.id);
        try {
            if (contact.source === 'family') await familyApi.removeFamilyMember(contact.id);
            else await directoryApi.deleteContact(contact.id);
            setContacts((current) => current?.filter((item) => item.id !== contact.id) ?? null);
            setError(null);
        } catch (error: unknown) {
            setError(getErrorMessage(error));
        } finally {
            setDeletingContactId(null);
        }
    };

    const confirmDelete = (contact: DirectoryContact) => {
        const familyMember = contact.source === 'family';
        NativeAlert.alert(familyMember ? 'Retirer l’accès de ce proche ?' : 'Supprimer ce contact ?', familyMember
            ? `${contact.fullName} ne pourra plus consulter vos informations ni recevoir vos alertes.`
            : `${contact.fullName} ne figurera plus dans votre répertoire.`, [
            { text: 'Annuler', style: 'cancel' },
            { text: 'Supprimer', style: 'destructive', onPress: () => { void removeContact(contact); } },
        ]);
    };

    return (
        <Screen
            reserveTabBarSpace
            refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => { void refresh(); }} />}
        >
            <AppText variant="small" color={colors.primary} style={styles.eyebrow}>POUR JOINDRE QUELQU’UN</AppText>
            <AppText variant="huge">Mes contacts</AppText>
            <AppText color={colors.inkSoft}>Vos proches et les personnes que vous souhaitez joindre.</AppText>
            <ErrorText message={error} />

            <DirectoryToolbar
                search={search}
                onSearchChange={setSearch}
                countLabel={countLabel}
                formOpen={showForm}
                onToggleForm={toggleForm}
            />

            {showForm && <ContactFormCard
                editing={editingContactId !== null}
                fullName={fullName}
                phone={phone}
                email={email}
                error={formError}
                saving={saving}
                onFullNameChange={setFullName}
                onPhoneChange={setPhone}
                onEmailChange={setEmail}
                onSave={() => { void saveContact(); }}
            />}

            {contacts === null && !error && <ActivityIndicator color={colors.primary} />}
            {contacts?.length === 0 && <DirectoryEmptyState />}
            {contacts && contacts.length > 0 && filteredContacts.length === 0 && <SearchEmptyState />}

            {familyContacts.length > 0 && <ContactGroup title="Mes proches" subtitle="Les personnes liées à votre compte" count={familyContacts.length} Icon={UsersRound} contacts={familyContacts} deletingContactId={deletingContactId} onEdit={startEditing} onDelete={confirmDelete} onCall={(value) => { void openContact(`tel:${value}`); }} onEmail={(value) => { void openContact(`mailto:${value}`); }} />}
            {personalContacts.length > 0 && <ContactGroup title="Autres contacts" subtitle="Les personnes que vous avez ajoutées" count={personalContacts.length} Icon={ContactRound} contacts={personalContacts} deletingContactId={deletingContactId} onEdit={startEditing} onDelete={confirmDelete} onCall={(value) => { void openContact(`tel:${value}`); }} onEmail={(value) => { void openContact(`mailto:${value}`); }} />}
        </Screen>
    );
}

function filterContacts(contacts: DirectoryContact[], query: string): DirectoryContact[] {
    const normalizedQuery = query.trim().toLocaleLowerCase('fr-FR');
    if (!normalizedQuery) return contacts;

    return contacts.filter((contact) =>
        [contact.fullName, contact.phone, contact.email]
            .filter(Boolean)
            .join(' ')
            .toLocaleLowerCase('fr-FR')
            .includes(normalizedQuery),
    );
}

function getContactCountLabel(contacts: DirectoryContact[] | null, resultCount: number, query: string): string {
    if (!contacts) return 'Chargement des contacts…';
    if (!query.trim()) return formatContactCount(contacts.length);
    return `${formatResultCount(resultCount)} sur ${formatContactCount(contacts.length)}`;
}

function formatContactCount(count: number): string {
    return `${count} contact${count === 1 ? '' : 's'}`;
}

function formatResultCount(count: number): string {
    return `${count} résultat${count === 1 ? '' : 's'}`;
}

interface DirectoryToolbarProps {
    readonly search: string;
    readonly onSearchChange: (value: string) => void;
    readonly countLabel: string;
    readonly formOpen: boolean;
    readonly onToggleForm: () => void;
}

function DirectoryToolbar({ search, onSearchChange, countLabel, formOpen, onToggleForm }: DirectoryToolbarProps): React.JSX.Element {
    const { colors } = useAppearance();
    const { textScale } = useAccessibility();
    return (
        <>
            <View style={[styles.searchField, { borderColor: colors.line, backgroundColor: colors.surface }]}>
                    <Search size={22} color={colors.inkSoft} />
                    <TextInput
                        accessibilityLabel="Rechercher un contact"
                        placeholder="Nom, téléphone ou e-mail"
                        placeholderTextColor={colors.inkSoft}
                        value={search}
                        onChangeText={onSearchChange}
                        returnKeyType="search"
                        style={[styles.searchInput, { color: colors.ink, fontSize: font.body * textScale }]}
                    />
                    {!!search && <Pressable accessibilityRole="button" accessibilityLabel="Effacer la recherche" onPress={() => onSearchChange('')} style={styles.clearSearch}>
                        <X size={20} color={colors.inkSoft} />
                    </Pressable>}
            </View>
            <View style={styles.toolbarFooter}>
                <AppText variant="small" color={colors.inkSoft}>{countLabel}</AppText>
                <Pressable
                    accessibilityRole="button"
                    accessibilityLabel={formOpen ? 'Fermer le formulaire' : 'Ajouter une personne au répertoire'}
                    onPress={onToggleForm}
                    style={({ pressed }) => [styles.addButton, { backgroundColor: formOpen ? colors.surface : colors.primary, borderColor: formOpen ? colors.line : colors.primary }, pressed && styles.pressed]}
                >
                    {formOpen ? <X size={21} color={colors.ink} /> : <Plus size={21} color={colors.white} />}
                    <AppText variant="small" color={formOpen ? colors.ink : colors.white} style={styles.addButtonLabel}>{formOpen ? 'Fermer' : 'Ajouter un contact'}</AppText>
                </Pressable>
            </View>
        </>
    );
}

interface ContactFormCardProps {
    readonly editing: boolean;
    readonly fullName: string;
    readonly phone: string;
    readonly email: string;
    readonly error: string | null;
    readonly saving: boolean;
    readonly onFullNameChange: (value: string) => void;
    readonly onPhoneChange: (value: string) => void;
    readonly onEmailChange: (value: string) => void;
    readonly onSave: () => void;
}

function ContactFormCard({
    editing,
    fullName,
    phone,
    email,
    error,
    saving,
    onFullNameChange,
    onPhoneChange,
    onEmailChange,
    onSave,
}: ContactFormCardProps): React.JSX.Element {
    const { colors } = useAppearance();
    return (
        <Card style={styles.formCard}>
            <View style={styles.formHeading}>
                <View style={[styles.formIcon, { backgroundColor: colors.primarySoft }]}><UserRound size={23} color={colors.primary} /></View>
                <View style={styles.formHeadingCopy}>
                    <AppText variant="body" style={styles.formTitle}>{editing ? 'Modifier le contact' : 'Ajouter un contact'}</AppText>
                    <AppText variant="small" color={colors.inkSoft}>Le nom et le téléphone sont nécessaires.</AppText>
                </View>
            </View>
            <Input label="Nom" value={fullName} onChangeText={onFullNameChange} autoCapitalize="words" maxLength={100} />
            <Input label="Téléphone" value={phone} onChangeText={onPhoneChange} keyboardType="phone-pad" maxLength={30} />
            <Input label="E-mail (facultatif)" value={email} onChangeText={onEmailChange} keyboardType="email-address" autoCapitalize="none" maxLength={255} />
            <ErrorText message={error} />
            <Button
                label={editing ? 'Enregistrer les modifications' : 'Enregistrer le contact'}
                onPress={onSave}
                loading={saving}
                disabled={!fullName.trim() || !phone.trim()}
                size="compact"
            />
        </Card>
    );
}

function DirectoryEmptyState(): React.JSX.Element {
    return (
        <Card>
            <AppText variant="title">Votre répertoire est vide</AppText>
            <AppText>Ajoutez une personne ou partagez votre code depuis Profil pour retrouver votre famille ici.</AppText>
        </Card>
    );
}

function SearchEmptyState(): React.JSX.Element {
    return (
        <Card>
            <AppText variant="title">Aucun contact trouvé</AppText>
            <AppText>Essayez avec un autre nom, numéro ou e-mail.</AppText>
        </Card>
    );
}

interface ContactGroupProps {
    readonly title: string;
    readonly subtitle: string;
    readonly count: number;
    readonly Icon: typeof UsersRound;
    readonly contacts: DirectoryContact[];
    readonly deletingContactId: string | null;
    readonly onEdit: (contact: DirectoryContact) => void;
    readonly onDelete: (contact: DirectoryContact) => void;
    readonly onCall: (phone: string) => void;
    readonly onEmail: (email: string) => void;
}

function ContactGroup({ title, subtitle, count, Icon, contacts, deletingContactId, onEdit, onDelete, onCall, onEmail }: ContactGroupProps): React.JSX.Element {
    const { colors } = useAppearance();
    return (
        <View style={styles.group}>
            <View style={styles.groupHeading}>
                <View style={[styles.groupIcon, { backgroundColor: colors.primarySoft }]}><Icon size={21} color={colors.primary} /></View>
                <View style={styles.groupCopy}>
                    <AppText variant="body" style={styles.groupTitle}>{title}</AppText>
                    <AppText variant="small" color={colors.inkSoft}>{subtitle}</AppText>
                </View>
                <View style={[styles.countBadge, { backgroundColor: colors.surface, borderColor: colors.line }]}><AppText variant="small" style={styles.countText}>{count}</AppText></View>
            </View>
            {contacts.map((contact) => <DirectoryContactCard
                key={contact.id}
                contact={contact}
                deleting={deletingContactId === contact.id}
                onEdit={() => onEdit(contact)}
                onDelete={() => onDelete(contact)}
                onCall={onCall}
                onEmail={onEmail}
            />)}
        </View>
    );
}

interface DirectoryContactCardProps {
    readonly contact: DirectoryContact;
    readonly deleting: boolean;
    readonly onEdit: () => void;
    readonly onDelete: () => void;
    readonly onCall: (phone: string) => void;
    readonly onEmail: (email: string) => void;
}

function DirectoryContactCard({ contact, deleting, onEdit, onDelete, onCall, onEmail }: DirectoryContactCardProps): React.JSX.Element {
    const { colors } = useAppearance();
    const phone = contact.phone;
    const email = contact.email;
    // Un lien famille peut être révoqué ici; les contacts personnels restent modifiables.
    const canManage = contact.source === 'personal';
    const canRemove = contact.source === 'family' || canManage;

    return (
        <Card style={styles.contactCard}>
            <View style={styles.contactHeader}>
                <View style={[styles.avatar, { backgroundColor: colors.primarySoft }]}>
                    <AppText variant="title" color={colors.primary} style={styles.avatarText}>{getInitials(contact.fullName)}</AppText>
                </View>
                <View style={styles.contactDetails}>
                    <AppText variant="body" style={styles.contactName}>{contact.fullName}</AppText>
                    <View style={[styles.relationshipBadge, { backgroundColor: contact.source === 'family' ? colors.okSoft : colors.primarySoft }]}>
                        <AppText variant="small" color={contact.source === 'family' ? colors.ok : colors.primary} style={styles.relationshipText}>{contact.source === 'family' ? 'Proche' : 'Contact personnel'}</AppText>
                    </View>
                </View>
                {canRemove && <View style={styles.manageActions}>
                    {canManage && <IconAction label={`Modifier ${contact.fullName}`} disabled={deleting} onPress={onEdit} icon={<Pencil size={19} color={colors.primary} />} />}
                    <IconAction label={canManage ? `Supprimer ${contact.fullName}` : `Retirer l’accès de ${contact.fullName}`} destructive disabled={deleting} onPress={onDelete} icon={<Trash2 size={19} color={colors.danger} />} />
                </View>}
            </View>
            {!!phone && <AppText color={colors.inkSoft} style={styles.contactInfo}>{phone}</AppText>}
            {!!email && <AppText variant="small" color={colors.inkSoft} style={styles.contactInfo}>{email}</AppText>}
            {!phone && !email && <AppText variant="small" color={colors.inkSoft} style={styles.contactInfo}>Aucun numéro ni e-mail enregistré.</AppText>}
            {(phone || email) && <View style={styles.contactActions}>
                {!!phone && <ContactAction primary icon={<Phone size={20} color={colors.white} />} label="Appeler" onPress={() => onCall(phone)} />}
                {!!email && <ContactAction icon={<Mail size={19} color={colors.primary} />} label="Écrire un e-mail" onPress={() => onEmail(email)} />}
            </View>}
        </Card>
    );
}

function getInitials(name: string): string {
    return name.trim().split(/\s+/).slice(0, 2).map((part) => part[0]?.toLocaleUpperCase('fr-FR') ?? '').join('');
}

function ContactAction({ icon, label, onPress, primary }: { readonly icon: React.ReactNode; readonly label: string; readonly onPress: () => void; readonly primary?: boolean }) {
    const { colors } = useAppearance();
    return (
        <Pressable
            accessibilityRole="button"
            accessibilityLabel={label}
            onPress={onPress}
            style={({ pressed }) => [styles.contactAction, { backgroundColor: primary ? colors.primary : colors.primarySoft, borderColor: primary ? colors.primary : colors.line }, pressed && styles.pressed]}
        >
            {icon}
            <AppText variant="small" color={primary ? colors.white : colors.primary} style={styles.actionLabel}>{label}</AppText>
        </Pressable>
    );
}

function IconAction({ icon, label, onPress, destructive, disabled }: { readonly icon: React.ReactNode; readonly label: string; readonly onPress: () => void; readonly destructive?: boolean; readonly disabled?: boolean }) {
    const { colors } = useAppearance();
    return (
        <Pressable
            accessibilityRole="button"
            accessibilityLabel={label}
            disabled={disabled}
            onPress={onPress}
            style={({ pressed }) => [
                styles.iconAction,
                { backgroundColor: destructive ? colors.dangerSoft : colors.primarySoft },
                pressed && styles.pressed,
                disabled && styles.disabled,
            ]}
        >
            {icon}
        </Pressable>
    );
}

const styles = StyleSheet.create({
    eyebrow: { fontWeight: '700', letterSpacing: 0.8 },
    searchField: { minHeight: 58, flexDirection: 'row', alignItems: 'center', gap: spacing.sm, borderWidth: 1, borderRadius: radius.button, paddingHorizontal: spacing.md },
    searchInput: { flex: 1, minWidth: 0, minHeight: 50 },
    clearSearch: { width: 48, height: 48, alignItems: 'center', justifyContent: 'center' },
    toolbarFooter: { alignItems: 'stretch', gap: spacing.sm },
    addButton: { minHeight: 56, borderWidth: 1, borderRadius: radius.button, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: spacing.xs, paddingHorizontal: spacing.md },
    addButtonLabel: { fontWeight: '700' },
    group: { gap: spacing.sm, marginTop: spacing.xs },
    groupHeading: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, marginBottom: spacing.xs },
    groupIcon: { width: 48, height: 48, borderRadius: radius.icon, alignItems: 'center', justifyContent: 'center' },
    groupCopy: { flex: 1, gap: 1 },
    groupTitle: { fontWeight: '700' },
    countBadge: { minWidth: 32, height: 32, borderRadius: radius.pill, borderWidth: 1, alignItems: 'center', justifyContent: 'center' },
    countText: { fontWeight: '700' },
    formCard: { padding: spacing.md, gap: spacing.sm },
    formHeading: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, marginBottom: spacing.xs },
    formIcon: { width: 52, height: 52, borderRadius: radius.icon, alignItems: 'center', justifyContent: 'center' },
    formHeadingCopy: { flex: 1, gap: 2 },
    formTitle: { fontWeight: '700' },
    contactCard: { padding: spacing.md, gap: spacing.sm },
    contactName: { flex: 1, fontWeight: '700' },
    contactHeader: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
    avatar: { width: 56, height: 56, borderRadius: radius.icon, alignItems: 'center', justifyContent: 'center' },
    avatarText: { fontWeight: '700' },
    contactDetails: { flex: 1, gap: spacing.xs },
    relationshipBadge: { alignSelf: 'flex-start', borderRadius: radius.pill, paddingHorizontal: 10, paddingVertical: 3 },
    relationshipText: { fontWeight: '700' },
    contactInfo: { marginLeft: 68 },
    contactActions: { flexDirection: 'row', gap: spacing.sm, marginTop: spacing.xs },
    contactAction: { flex: 1, minHeight: 56, borderWidth: 1, borderRadius: radius.button, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: spacing.sm, paddingHorizontal: spacing.sm },
    actionLabel: { fontWeight: '700' },
    manageActions: { flexDirection: 'row', justifyContent: 'flex-end', gap: spacing.sm },
    iconAction: { width: 48, height: 48, borderRadius: radius.icon, alignItems: 'center', justifyContent: 'center' },
    pressed: { opacity: 0.75 },
    disabled: { opacity: 0.5 },
});
