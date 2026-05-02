import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { Fragment, useCallback, useMemo, useState } from 'react';
import { Menu, Share2 } from 'lucide-react-native';
import { Image, Platform, Pressable, RefreshControl, ScrollView, Share, Switch, Text, TextInput, View } from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';

type ProfilePanelProps = {
  styles: Record<string, any>;
  profileSurface: 'public' | 'settings';
  setProfileSurface: (value: 'public' | 'settings') => void;
  profileSubTab: 'posts' | 'comments' | 'about';
  setProfileSubTab: (value: 'posts' | 'comments' | 'about') => void;
  displayName: string;
  specialization: string;
  companyEmail: string;
  userInitials: string;
  profileHandleSlug: string;
  profilePostMeta: string;
  /** Public posts count shown in the hero stats strip. */
  profilePostCount: number;
  profileConnectionsCount: number;
  profileBio: string;
  profileMarkets: string[];
  profileAvatarUrl: string;
  onSaveProfileCompletion: (fields: {
    fullName?: string;
    bio?: string;
    role?: string;
    markets?: string[];
  }) => Promise<void>;
  profilePost0Liked: boolean;
  setProfilePost0Liked: (updater: (v: boolean) => boolean) => void;
  profilePost1Liked: boolean;
  setProfilePost1Liked: (updater: (v: boolean) => boolean) => void;
  isDarkMode: boolean;
  setIsDarkMode: (value: boolean) => void;
  setScreen: (value: 'signin') => void;
  ContentCard: (props: { children: React.ReactNode; style?: any }) => React.ReactNode;
  AppButton: (props: { title: string; variant?: 'primary' | 'secondary'; onPress?: () => void }) => React.ReactNode;
};

export function ProfilePanel({
  styles,
  profileSurface,
  setProfileSurface,
  profileSubTab,
  setProfileSubTab,
  displayName,
  specialization,
  companyEmail,
  userInitials,
  profileHandleSlug,
  profilePostMeta,
  profilePostCount,
  profileConnectionsCount,
  profileBio,
  profileMarkets,
  profileAvatarUrl,
  onSaveProfileCompletion,
  profilePost0Liked,
  setProfilePost0Liked,
  profilePost1Liked,
  setProfilePost1Liked,
  isDarkMode,
  setIsDarkMode,
  setScreen,
  ContentCard,
  AppButton,
}: ProfilePanelProps) {
  const insets = useSafeAreaInsets();
  const [activeStep, setActiveStep] = useState<'name' | 'bio' | 'role' | 'markets' | null>(null);
  const [draftFirstName, setDraftFirstName] = useState(displayName.split(' ')[0] ?? '');
  const [draftLastName, setDraftLastName] = useState(displayName.split(' ').slice(1).join(' '));
  const [draftBio, setDraftBio] = useState(profileBio);
  const [draftRole, setDraftRole] = useState(specialization);
  const [draftMarkets, setDraftMarkets] = useState<string[]>(profileMarkets);
  const [savingStep, setSavingStep] = useState<null | 'name' | 'bio' | 'role' | 'markets'>(null);
  const [showInSearch, setShowInSearch] = useState(true);
  const [allowVendorsText, setAllowVendorsText] = useState(false);
  const [pushNotifications, setPushNotifications] = useState(true);
  const [emailNotifications, setEmailNotifications] = useState(true);
  const [inAppNotifications, setInAppNotifications] = useState(true);
  const [notifNewMessages, setNotifNewMessages] = useState(true);
  const [notifConnections, setNotifConnections] = useState(true);
  const [notifVendorUpdates, setNotifVendorUpdates] = useState(true);
  const [notifCommunityActivity, setNotifCommunityActivity] = useState(true);
  const [notifDealAlerts, setNotifDealAlerts] = useState(true);
  const [isProfileRefreshing, setIsProfileRefreshing] = useState(false);
  const ROLE_OPTIONS = [
    'Real Estate Agent',
    'Property Manager',
    'Investor',
    'Landlord',
    'Vendor',
    'Lender',
    'Other',
  ];
  const MARKET_OPTIONS = ['Orlando, FL', 'Tampa, FL', 'Miami, FL', 'Jacksonville, FL', 'Atlanta, GA', 'Dallas, TX'];
  const profileLikesCount = Number(profilePost0Liked) + Number(profilePost1Liked);
  const careerStats = useMemo(
    () => [
      { value: String(profileConnectionsCount), label: 'Connections' as const },
      { value: String(profilePostCount), label: 'Posts' as const },
      { value: String(profileLikesCount), label: 'Likes' as const },
    ],
    [profileConnectionsCount, profilePostCount, profileLikesCount],
  );
  const statColumnStyles = useMemo(
    () => [
      {
        cell: [styles.profileStatsCell, styles.profileStatsCellLeft],
        valueAlign: styles.profileStatsValueAlignLeft,
        labelAlign: styles.profileStatsLabelAlignLeft,
      },
      {
        cell: [styles.profileStatsCell, styles.profileStatsCellCenter],
        valueAlign: styles.profileStatsValueAlignCenter,
        labelAlign: styles.profileStatsLabelAlignCenter,
      },
      {
        cell: [styles.profileStatsCell, styles.profileStatsCellRight],
        valueAlign: styles.profileStatsValueAlignRight,
        labelAlign: styles.profileStatsLabelAlignRight,
      },
    ],
    [styles],
  );
  const completion = useMemo(() => {
    const hasName = Boolean(displayName && displayName.trim().length > 1);
    const hasBio = Boolean(profileBio && profileBio.trim().length > 0);
    const hasRole = Boolean(specialization && specialization.trim().length > 0);
    const hasMarkets = profileMarkets.length > 0;
    const doneCount = [hasName, hasBio, hasRole, hasMarkets].filter(Boolean).length;
    return { hasName, hasBio, hasRole, hasMarkets, doneCount };
  }, [displayName, profileBio, specialization, profileMarkets]);
  const handleShareProfile = async () => {
    try {
      await Share.share({
        message: `Check out ${displayName || 'this member'} on Sterling Hollow: @${profileHandleSlug}`,
      });
    } catch {
      // Ignore share sheet cancellation/failure.
    }
  };
  const handleProfileRefresh = useCallback(async () => {
    if (isProfileRefreshing) return;
    setIsProfileRefreshing(true);
    try {
      await new Promise((resolve) => setTimeout(resolve, 550));
    } finally {
      setIsProfileRefreshing(false);
    }
  }, [isProfileRefreshing]);
  const saveStep = async (step: 'name' | 'bio' | 'role' | 'markets') => {
    try {
      setSavingStep(step);
      if (step === 'name') {
        await onSaveProfileCompletion({ fullName: `${draftFirstName} ${draftLastName}`.trim() });
      } else if (step === 'bio') {
        await onSaveProfileCompletion({ bio: draftBio });
      } else if (step === 'role') {
        await onSaveProfileCompletion({ role: draftRole });
      } else {
        await onSaveProfileCompletion({ markets: draftMarkets });
      }
      setActiveStep(null);
    } finally {
      setSavingStep(null);
    }
  };
  const closeSettingsDrawer = () => setProfileSurface('public');

  const renderProfileSettingsContent = () => (
    <>
      <View style={styles.profileSettingsSectionCard}>
        <Text style={styles.profileSettingsSectionTitle}>1. Account</Text>
        <View style={[styles.profileHeader, { marginTop: 14 }]}>
          <View style={styles.avatarCircle}>
            {profileAvatarUrl ? (
              <Image source={{ uri: profileAvatarUrl }} style={styles.memberAvatarImageFill} resizeMode="cover" />
            ) : (
              <Text style={styles.avatarText}>{userInitials}</Text>
            )}
          </View>
          <View style={{ flex: 1, minWidth: 0 }}>
            <Text style={styles.cardTitle} numberOfLines={1}>
              {displayName}
            </Text>
            <Text style={styles.itemSubtext} numberOfLines={1}>
              {specialization || 'Property Manager'}
            </Text>
            <Text style={styles.itemSubtext} numberOfLines={1}>
              @{profileHandleSlug}
            </Text>
          </View>
        </View>
        <Pressable style={[styles.profileSettingRow, styles.profileSettingRowFirst]}>
          <View style={{ flex: 1 }}>
            <Text style={styles.profileSettingTitle}>Email Address</Text>
            <Text style={styles.profileSettingSubtitle}>{companyEmail || 'member@sterlinghollow.com'}</Text>
          </View>
          <Text style={styles.profileSettingMetaText}>Change</Text>
        </Pressable>
        <Pressable style={styles.profileSettingRow}>
          <Text style={styles.profileSettingTitle}>Change Password</Text>
          <Ionicons name="chevron-forward" size={16} color="#64748B" />
        </Pressable>
        <Pressable style={styles.profileSettingRow}>
          <Text style={styles.profileSettingTitle}>Birthday (for age verification)</Text>
          <Ionicons name="chevron-forward" size={16} color="#64748B" />
        </Pressable>
        <Pressable style={styles.profileSettingRow}>
          <Text style={styles.profileSettingTitle}>Gender (optional)</Text>
          <Ionicons name="chevron-forward" size={16} color="#64748B" />
        </Pressable>
        <Pressable style={styles.profileSettingRow}>
          <Text style={styles.profileSettingTitle}>Username</Text>
          <Text style={styles.profileSettingMetaText}>Edit</Text>
        </Pressable>
      </View>

      <View style={styles.profileSettingsSectionCard}>
        <Text style={styles.profileSettingsSectionTitle}>2. Privacy &amp; Safety</Text>
        <View style={[styles.profileSettingRow, styles.profileSettingRowFirst]}>
          <Text style={styles.profileSettingTitle}>Show up in search results</Text>
          <Switch value={showInSearch} onValueChange={setShowInSearch} trackColor={{ false: '#CBD5E1', true: '#60A5FA' }} />
        </View>
        <Pressable style={styles.profileSettingRow}>
          <View style={{ flex: 1 }}>
            <Text style={styles.profileSettingTitle}>Allow messages from</Text>
            <Text style={styles.profileSettingSubtitle}>Everyone / Accounts older than 30 days / Nobody</Text>
          </View>
          <Text style={styles.profileSettingMetaText}>Everyone</Text>
        </Pressable>
        <View style={styles.profileSettingRow}>
          <Text style={styles.profileSettingTitle}>Allow vendors to text you</Text>
          <Switch value={allowVendorsText} onValueChange={setAllowVendorsText} trackColor={{ false: '#CBD5E1', true: '#60A5FA' }} />
        </View>
        <Pressable style={styles.profileSettingRow}>
          <Text style={styles.profileSettingTitle}>Manage Blocked Accounts</Text>
          <Ionicons name="chevron-forward" size={16} color="#64748B" />
        </Pressable>
      </View>

      <View style={styles.profileSettingsSectionCard}>
        <Text style={styles.profileSettingsSectionTitle}>3. Notifications</Text>
        <View style={[styles.profileSettingRow, styles.profileSettingRowFirst]}>
          <Text style={styles.profileSettingTitle}>Push Notifications</Text>
          <Switch value={pushNotifications} onValueChange={setPushNotifications} trackColor={{ false: '#CBD5E1', true: '#60A5FA' }} />
        </View>
        <View style={styles.profileSettingRow}>
          <Text style={styles.profileSettingTitle}>Email Notifications</Text>
          <Switch value={emailNotifications} onValueChange={setEmailNotifications} trackColor={{ false: '#CBD5E1', true: '#60A5FA' }} />
        </View>
        <View style={styles.profileSettingRow}>
          <Text style={styles.profileSettingTitle}>In-App Notifications</Text>
          <Switch value={inAppNotifications} onValueChange={setInAppNotifications} trackColor={{ false: '#CBD5E1', true: '#60A5FA' }} />
        </View>
        <View style={styles.profileSettingRow}>
          <Text style={styles.profileSettingTitle}>New messages</Text>
          <Switch value={notifNewMessages} onValueChange={setNotifNewMessages} trackColor={{ false: '#CBD5E1', true: '#60A5FA' }} />
        </View>
        <View style={styles.profileSettingRow}>
          <Text style={styles.profileSettingTitle}>New connection requests</Text>
          <Switch value={notifConnections} onValueChange={setNotifConnections} trackColor={{ false: '#CBD5E1', true: '#60A5FA' }} />
        </View>
        <View style={styles.profileSettingRow}>
          <Text style={styles.profileSettingTitle}>Vendor updates / quotes</Text>
          <Switch value={notifVendorUpdates} onValueChange={setNotifVendorUpdates} trackColor={{ false: '#CBD5E1', true: '#60A5FA' }} />
        </View>
        <View style={styles.profileSettingRow}>
          <Text style={styles.profileSettingTitle}>Community activity</Text>
          <Switch value={notifCommunityActivity} onValueChange={setNotifCommunityActivity} trackColor={{ false: '#CBD5E1', true: '#60A5FA' }} />
        </View>
        <View style={styles.profileSettingRow}>
          <Text style={styles.profileSettingTitle}>Deal alerts</Text>
          <Switch value={notifDealAlerts} onValueChange={setNotifDealAlerts} trackColor={{ false: '#CBD5E1', true: '#60A5FA' }} />
        </View>
      </View>

      <View style={styles.profileSettingsSectionCard}>
        <Text style={styles.profileSettingsSectionTitle}>4. Payments &amp; Billing</Text>
        <Pressable style={[styles.profileSettingRow, styles.profileSettingRowFirst]}>
          <Text style={styles.profileSettingTitle}>Payment Methods (Add/View Cards)</Text>
          <Ionicons name="chevron-forward" size={16} color="#64748B" />
        </Pressable>
        <Pressable style={styles.profileSettingRow}>
          <Text style={styles.profileSettingTitle}>Transaction History</Text>
          <Ionicons name="chevron-forward" size={16} color="#64748B" />
        </Pressable>
        <Pressable style={styles.profileSettingRow}>
          <Text style={styles.profileSettingTitle}>Billing Address</Text>
          <Ionicons name="chevron-forward" size={16} color="#64748B" />
        </Pressable>
        <Pressable style={styles.profileSettingRow}>
          <View style={{ flex: 1 }}>
            <Text style={styles.profileSettingTitle}>In-App Purchases</Text>
            <Text style={styles.profileSettingSubtitle}>Learn how payments and purchases work in SterlingHollow.</Text>
          </View>
          <Ionicons name="chevron-forward" size={16} color="#64748B" />
        </Pressable>
        <Pressable style={styles.profileSettingRow}>
          <Text style={styles.profileSettingTitle}>Refund Policy</Text>
          <Ionicons name="open-outline" size={16} color="#64748B" />
        </Pressable>
      </View>

      <View style={styles.profileSettingsSectionCard}>
        <Text style={styles.profileSettingsSectionTitle}>5. Advanced</Text>
        <Pressable style={[styles.profileSettingRow, styles.profileSettingRowFirst]}>
          <Text style={styles.profileSettingTitle}>Clear Local History / Cache</Text>
          <Ionicons name="chevron-forward" size={16} color="#64748B" />
        </Pressable>
        <Pressable style={styles.profileSettingRow}>
          <Text style={styles.profileSettingTitle}>Data Usage</Text>
          <Ionicons name="chevron-forward" size={16} color="#64748B" />
        </Pressable>
        <Pressable style={styles.profileSettingRow}>
          <Text style={styles.profileSettingTitle}>Language</Text>
          <Text style={styles.profileSettingMetaText}>English</Text>
        </Pressable>
        <View style={styles.profileSettingRow}>
          <Text style={styles.profileSettingTitle}>App Version</Text>
          <Text style={styles.profileSettingMetaText}>1.0.0</Text>
        </View>
      </View>

      <View style={styles.profileSettingsSectionCard}>
        <Text style={styles.profileSettingsSectionTitle}>6. About &amp; Support</Text>
        <Pressable style={[styles.profileSettingRow, styles.profileSettingRowFirst]}>
          <Text style={styles.profileSettingTitle}>SterlingHollow Rules</Text>
          <Ionicons name="open-outline" size={16} color="#64748B" />
        </Pressable>
        <Pressable style={styles.profileSettingRow}>
          <Text style={styles.profileSettingTitle}>Privacy Policy</Text>
          <Ionicons name="open-outline" size={16} color="#64748B" />
        </Pressable>
        <Pressable style={styles.profileSettingRow}>
          <Text style={styles.profileSettingTitle}>User Agreement</Text>
          <Ionicons name="open-outline" size={16} color="#64748B" />
        </Pressable>
        <Pressable style={styles.profileSettingRow}>
          <Text style={styles.profileSettingTitle}>Help Center</Text>
          <Ionicons name="chevron-forward" size={16} color="#64748B" />
        </Pressable>
        <Pressable style={styles.profileSettingRow}>
          <Text style={styles.profileSettingTitle}>Report an Issue</Text>
          <Ionicons name="chevron-forward" size={16} color="#64748B" />
        </Pressable>
        <Pressable style={styles.profileSettingDangerRow}>
          <Text style={styles.profileSettingDangerText}>Delete Account</Text>
        </Pressable>
      </View>

      <View style={styles.profileSettingsSectionCard}>
        <Text style={styles.profileSettingsSectionTitle}>Session</Text>
        <Text style={[styles.profileSettingsSectionSub, { marginBottom: 10 }]}>Sign out from this device only.</Text>
        <View style={styles.bulkButtonRow}>
          <AppButton title="Sign out" variant="secondary" onPress={() => setScreen('signin')} />
        </View>
      </View>
    </>
  );

  if (profileSurface === 'settings') {
    return (
      <SafeAreaView style={styles.profileSettingsSafeArea} edges={['top', 'bottom']}>
        <Pressable
          style={({ pressed }) => [styles.profileBackBar, pressed && { opacity: 0.75 }]}
          onPress={closeSettingsDrawer}
          accessibilityRole="button"
          accessibilityLabel="Back to profile"
        >
          <Ionicons name="chevron-back" size={22} color="#0F172A" />
          <Text style={styles.profileBackLabel}>Profile</Text>
        </Pressable>
        <ScrollView
          style={{ flex: 1 }}
          contentContainerStyle={styles.profileSettingsDrawerContent}
          showsVerticalScrollIndicator={false}
          refreshControl={
            Platform.OS === 'ios' ? (
              <RefreshControl refreshing={isProfileRefreshing} onRefresh={handleProfileRefresh} />
            ) : undefined
          }
        >
          {renderProfileSettingsContent()}
        </ScrollView>
      </SafeAreaView>
    );
  }

  return (
    <View style={{ flex: 1, overflow: 'visible', backgroundColor: 'transparent' }}>
      <View style={[styles.profileBannerTopActions, { top: insets.top + 8 }]}>
        <Pressable
          style={({ pressed }) => [styles.profileBannerIconBtn, pressed && { opacity: 0.78 }]}
          onPress={handleShareProfile}
          accessibilityRole="button"
          accessibilityLabel="Share profile"
          hitSlop={8}
        >
          <Share2 size={20} color="rgba(255, 255, 255, 0.96)" />
        </Pressable>
        <Pressable
          style={({ pressed }) => [styles.profileBannerIconBtn, pressed && { opacity: 0.78 }]}
          onPress={() => setProfileSurface('settings')}
          accessibilityRole="button"
          accessibilityLabel="Menu"
          hitSlop={8}
        >
          <Menu size={22} color="rgba(255, 255, 255, 0.96)" />
        </Pressable>
      </View>
      <ScrollView
        style={{ flex: 1 }}
        contentContainerStyle={styles.profilePublicScrollContent}
        showsVerticalScrollIndicator={false}
        refreshControl={
          Platform.OS === 'ios' ? (
            <RefreshControl refreshing={isProfileRefreshing} onRefresh={handleProfileRefresh} />
          ) : undefined
        }
      >
      <View style={styles.profileHeroOuter}>
        <View style={styles.profileBannerCard}>
          <Image
            source={{ uri: 'https://picsum.photos/seed/shprofilebanner/900/360' }}
            style={[styles.profileBannerImage, styles.memberBannerImageTall]}
            resizeMode="cover"
            accessibilityLabel="Profile banner"
          />
          <LinearGradient
            pointerEvents="none"
            colors={['rgba(0,0,0,0)', 'rgba(0,0,0,0.28)', 'rgba(0,0,0,0.7)', '#000000']}
            style={styles.profileBannerGradient}
          />
          <View style={styles.profileHeroOverlay} pointerEvents="box-none">
            <View style={styles.profileHeroStack}>
              <View style={styles.profileAvatarLarge}>
                {profileAvatarUrl ? (
                  <Image source={{ uri: profileAvatarUrl }} style={styles.memberAvatarImageFill} resizeMode="cover" />
                ) : (
                  <Text style={styles.profileAvatarLargeText}>{userInitials}</Text>
                )}
              </View>
              <View style={styles.memberNameRowInline}>
                <Text style={[styles.profileHeroBannerName, styles.profileHeroNameBelow]}>{displayName}</Text>
                <Ionicons
                  name="checkmark-circle"
                  size={15}
                  color="#3B82F6"
                  accessibilityLabel="Verified account"
                />
              </View>
              <Text style={[styles.profileHeroFollowers, styles.memberSoftHeadline]}>{profilePostMeta}</Text>
              <Text style={styles.memberHandleFollowers}>
                @{profileHandleSlug} · {profileConnectionsCount} connections
              </Text>
              <Pressable
                style={({ pressed }) => [styles.memberHeroAddFriendBtn, pressed && { opacity: 0.88 }]}
                onPress={() => setProfileSurface('settings')}
                accessibilityRole="button"
                accessibilityLabel="Edit profile and settings"
              >
                <Text style={styles.memberHeroAddFriendBtnText}>Edit profile</Text>
              </Pressable>
              <View style={styles.profileHeroStatsBleed}>
                <LinearGradient
                  colors={[
                    'rgba(0,0,0,0)',
                    'rgba(0,0,0,0.18)',
                    'rgba(0,0,0,0.48)',
                    'rgba(0,0,0,0.78)',
                    'rgba(0,0,0,0.96)',
                  ]}
                  start={{ x: 0.5, y: 0 }}
                  end={{ x: 0.5, y: 1 }}
                  style={styles.profileStatsGradient}
                >
                <View style={styles.profileStatsRow}>
                  {careerStats.map((s, i) => {
                    const col = statColumnStyles[i]!;
                    return (
                      <Fragment key={`${i}-${s.label}`}>
                        {i > 0 ? <View style={styles.profileStatsDivider} /> : null}
                        <View
                          style={col.cell}
                          accessible
                          accessibilityLabel={`${s.value}, ${s.label}`}
                        >
                          <Text
                            style={[
                              styles.profileStatsValue,
                              'compactValue' in s && s.compactValue ? styles.profileStatsValueNarrow : null,
                              col.valueAlign,
                            ]}
                            numberOfLines={2}
                          >
                            {s.value}
                          </Text>
                          <Text style={[styles.profileStatsLabel, col.labelAlign]} numberOfLines={2}>
                            {s.label}
                          </Text>
                        </View>
                      </Fragment>
                    );
                  })}
                </View>
                </LinearGradient>
              </View>
            </View>
          </View>
        </View>
      </View>
      <View style={styles.profileSubTabsBar}>
        {(['posts', 'comments'] as const).map((tabId) => {
          const active = profileSubTab === tabId;
          return (
            <Pressable key={tabId} style={styles.profileSubTab} onPress={() => setProfileSubTab(tabId)}>
              <Text style={[styles.profileSubTabLabel, active && styles.profileSubTabLabelActive]}>
                {tabId === 'posts' ? 'Posts' : 'Comments'}
              </Text>
              <View style={styles.profileSubTabUnderlineTrack}>
                {active ? <View style={styles.profileSubTabUnderline} /> : null}
              </View>
            </Pressable>
          );
        })}
      </View>
      {profileSubTab === 'posts' ? (
        <View style={styles.profileTabPaneFullBleed}>
          <View style={styles.profileNoPostsHero}>
            <Text style={styles.profileNoPostsTitle} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.72}>
              You have yet to post anything
            </Text>
            <Text style={styles.profileNoPostsSubtitle}>
              Once you make a post inside of a community, it will show up right here. You can also create your own
              community.
            </Text>
            <View style={styles.profileNoPostsButtonWrap}>
              <AppButton title="Share a post" />
            </View>
          </View>
          <ContentCard style={styles.profilePostsFirstCard}>
            <Text style={styles.profileCompletionMainTitle}>Complete Your Profile</Text>
            <Text style={styles.profileCompletionProgress}>
              <Text style={styles.profileCompletionProgressAccent}>{completion.doneCount} OF 4</Text> COMPLETE
            </Text>

            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={styles.profileChecklistScrollContent}
              style={styles.profileChecklistScroll}
            >
              {([
                {
                  id: 'name' as const,
                  icon: 'person-outline' as const,
                  title: 'Add Your Name',
                  description: "Add your full name so your friends know it's you.",
                  done: completion.hasName,
                  addLabel: 'Add Name',
                  editLabel: 'Edit Name',
                },
                {
                  id: 'bio' as const,
                  icon: 'chatbubble-ellipses-outline' as const,
                  title: 'Add a Bio',
                  description: 'Tell your followers and network about yourself.',
                  done: completion.hasBio,
                  addLabel: 'Add Bio',
                  editLabel: 'Edit Bio',
                },
                {
                  id: 'role' as const,
                  icon: 'briefcase-outline' as const,
                  title: 'Select Role in Real Estate',
                  description: 'Choose the role that best matches your work.',
                  done: completion.hasRole,
                  addLabel: 'Select Role',
                  editLabel: 'Edit Role',
                },
                {
                  id: 'markets' as const,
                  icon: 'location-outline' as const,
                  title: 'Select Markets They Serve',
                  description: 'Add the major markets where you actively operate.',
                  done: completion.hasMarkets,
                  addLabel: 'Select Markets',
                  editLabel: 'Edit Markets',
                },
              ] as const).map((item) => (
                <View
                  key={item.id}
                  style={[
                    styles.profileChecklistCardCompact,
                    item.done && styles.profileChecklistCardCompactDone,
                    activeStep === item.id && styles.profileChecklistCardCompactActive,
                  ]}
                >
                  <View style={[styles.profileChecklistIconCircleCompact, item.done && styles.profileChecklistIconCircleCompactDone]}>
                    <Ionicons name={item.done ? 'checkmark' : item.icon} size={16} color={item.done ? '#166534' : '#374151'} />
                  </View>
                  <Text style={styles.profileChecklistTitleCompact} numberOfLines={2}>
                    {item.title}
                  </Text>
                  <Text style={styles.profileChecklistDescriptionCompact} numberOfLines={3}>
                    {item.description}
                  </Text>
                  <View style={{ flex: 1 }} />
                  <Pressable
                    style={({ pressed }) => [
                      styles.profileChecklistCardBtn,
                      pressed && styles.profileChecklistCardBtnPressed,
                    ]}
                    onPress={() => setActiveStep(item.id)}
                  >
                    <Text style={styles.profileChecklistCardBtnText}>
                      {item.done ? item.editLabel : item.addLabel}
                    </Text>
                  </Pressable>
                </View>
              ))}
            </ScrollView>

            {activeStep ? (
              <View style={styles.profileChecklistEditor}>
                {activeStep === 'name' ? (
                  <>
                    <TextInput style={styles.input} value={draftFirstName} onChangeText={setDraftFirstName} placeholder="First name" />
                    <View style={{ height: 8 }} />
                    <TextInput style={styles.input} value={draftLastName} onChangeText={setDraftLastName} placeholder="Second name" />
                  </>
                ) : null}

                {activeStep === 'bio' ? (
                  <TextInput
                    style={[styles.input, { height: 90, textAlignVertical: 'top' }]}
                    multiline
                    value={draftBio}
                    onChangeText={setDraftBio}
                    placeholder="Write a short bio"
                  />
                ) : null}

                {activeStep === 'role' ? (
                  <View style={styles.optionList}>
                    {ROLE_OPTIONS.map((role) => {
                      const selected = draftRole === role;
                      return (
                        <Pressable
                          key={role}
                          onPress={() => setDraftRole(role)}
                          style={[styles.optionButton, selected && styles.optionButtonSelected]}
                        >
                          <Text style={[styles.optionText, selected && styles.optionTextSelected]}>{role}</Text>
                        </Pressable>
                      );
                    })}
                  </View>
                ) : null}

                {activeStep === 'markets' ? (
                  <View style={styles.optionList}>
                    {MARKET_OPTIONS.map((market) => {
                      const selected = draftMarkets.includes(market);
                      return (
                        <Pressable
                          key={market}
                          onPress={() =>
                            setDraftMarkets((prev) =>
                              prev.includes(market) ? prev.filter((m) => m !== market) : [...prev, market],
                            )
                          }
                          style={[styles.optionButton, selected && styles.optionButtonSelected]}
                        >
                          <Text style={[styles.optionText, selected && styles.optionTextSelected]}>{market}</Text>
                        </Pressable>
                      );
                    })}
                  </View>
                ) : null}

                <View style={styles.profileChecklistEditorActions}>
                  <Pressable style={styles.profileChecklistGhostBtn} onPress={() => setActiveStep(null)}>
                    <Text style={styles.profileChecklistGhostBtnText}>Cancel</Text>
                  </Pressable>
                  <Pressable
                    style={({ pressed }) => [
                      styles.profileChecklistCardBtn,
                      styles.profileChecklistCardBtnWide,
                      pressed && styles.profileChecklistCardBtnPressed,
                      savingStep === activeStep && styles.profileChecklistCardBtnDisabled,
                    ]}
                    onPress={() => saveStep(activeStep)}
                    disabled={Boolean(savingStep)}
                  >
                    <Text style={styles.profileChecklistCardBtnText}>
                      {savingStep === activeStep ? 'Saving...' : 'Save'}
                    </Text>
                  </Pressable>
                </View>
              </View>
            ) : null}
          </ContentCard>
        </View>
      ) : (
        <View style={styles.profileTabPaneFullBleed}>
          <View style={styles.profileNoPostsHero}>
            <Text style={styles.profileNoPostsTitle} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.72}>
              You don't have any comments yet
            </Text>
            <Text style={styles.profileNoPostsSubtitle}>When you comment on a post, it will appear here.</Text>
          </View>
        </View>
      )}
      </ScrollView>
    </View>
  );
}
