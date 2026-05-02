import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { useFonts } from 'expo-font';
import { PlayfairDisplay_400Regular } from '@expo-google-fonts/playfair-display/400Regular';
import { StatusBar } from 'expo-status-bar';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import Reanimated, {
  Extrapolation,
  interpolate,
  runOnJS,
  useAnimatedScrollHandler,
  useAnimatedStyle,
  useSharedValue,
  withTiming,
} from 'react-native-reanimated';
import { BottomSheetModalProvider } from '@gorhom/bottom-sheet';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { AuthFlow } from './src/features/auth/AuthFlow';
import {
  isUsernameAvailable,
  resendSignUpVerificationCode,
  saveOnboardingDetails,
  signInWithIdentifier,
  signUpCoreAccount,
  setUsernameForCurrentUser,
  verifySignUpEmailCode,
} from './src/lib/auth';
import { supabase } from './src/lib/supabase';
import { getOrFetchPropertyData } from './src/services/realEstateApiService';
import { CircleHubModal } from './src/features/circle/CircleHubModal';
import { HomeTopStrip, InboxTopStrip, OperationsTopStrip } from './src/components/AppTopStrips';
import { HomeComposeOverlay } from './src/components/HomeComposeOverlay';
import { CommunitiesDrawer } from './src/features/communities/CommunitiesDrawer';
import { CreateCommunityModal } from './src/features/communities/CreateCommunityModal';
import { useCommunities } from './src/features/communities/useCommunities';
import { HomeScreen } from './src/features/home/HomeScreen';
import { AddPropertyFlow } from './src/features/operations/AddPropertyFlow';
import { InboxPanel } from './src/features/inbox/InboxPanel';
import {
  EMPTY_PROPERTY_DRAFT,
  INITIAL_OPERATIONS_PROPERTIES,
  PROPERTY_USE_CASE_LABEL,
} from './src/features/operations/constants';
import { OperationsPanel } from './src/features/operations/OperationsPanel';
import { homeFeedNavigationRef } from './src/features/home/HomeFeedStack';
import { ProfileStack } from './src/features/profile/ProfileStack';
import { feedStyles } from './src/styles/feedStyles';
import { inboxStyles } from './src/styles/inboxStyles';
import { operationsStyles } from './src/styles/operationsStyles';
import { profileStyles } from './src/styles/profileStyles';
import type { InboxChatFilter, InboxSubTab } from './src/features/inbox/types';
import type {
  OperationsProperty,
  OperationsSubTab,
  PropertyDraft,
  PropertyUseCaseId,
} from './src/features/operations/types';
import {
  Animated,
  Easing,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  View,
  type StyleProp,
  type ViewStyle,
} from 'react-native';
import { SafeAreaProvider, SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';

type AuthScreen =
  | 'landing'
  | 'signin'
  | 'signup'
  | 'signupCredentials'
  | 'signupCode'
  | 'signupUsername'
  | 'onboarding'
  | 'app';
type AppTab = 'dashboard' | 'inbox' | 'operations' | 'profile';
type ProfileSubTab = 'posts' | 'comments' | 'about';
type Specialization =
  | ''
  | 'Real Estate Agent / Broker'
  | 'Property Manager'
  | 'Investor / Wholesaler'
  | 'Landlord / Property Owner'
  | 'Vendor / Contractor'
  | 'Lender / Title / Insurance'
  | 'Other';
type TabItem = {
  id: AppTab;
  icon: keyof typeof Ionicons.glyphMap;
  label: string;
};

const DRAWER_WIDTH = 318;
const DRAWER_ANIM_MS = 260;
const ONBOARDING_STEP_ANIM_MS = 300;
const ONBOARDING_PROGRESS_ANIM_MS = 420;
/** Reserved list padding under the floating home search strip (keep in sync with `appTopStrip` + row heights). */
const HOME_TOP_STRIP_HEIGHT = 50;
/** Total top inset for “all communities” feed when the search strip is fully visible; must match overlay translate. */
const HOME_TOP_INSET = HOME_TOP_STRIP_HEIGHT + 4;
/** Space reserved above the floating tab bar so list content clears it (home indicator is handled via `tabBarBottomOffset` / insets). */
const DASHBOARD_TAB_BAR_SLOT = 78;

const APP_LOGO = require('./assets/fullllogo.png');
const HOME_ICON_LOGO = require('./assets/shlogoicononly.png');

const TAB_ITEMS: TabItem[] = [
  { id: 'dashboard', icon: 'home-outline', label: 'Home' },
  { id: 'operations', icon: 'briefcase-outline', label: 'Operations' },
  { id: 'inbox', icon: 'mail-outline', label: 'Inbox' },
  { id: 'profile', icon: 'person-outline', label: 'You' },
];

function AppButton({
  title,
  variant = 'primary',
  onPress,
  disabled,
  fullWidth,
  tone = 'default',
  size = 'default',
}: {
  title: string;
  variant?: 'primary' | 'secondary';
  onPress?: () => void;
  disabled?: boolean;
  fullWidth?: boolean;
  tone?: 'default' | 'auth';
  size?: 'default' | 'compact';
}) {
  const compact = size === 'compact';
  return (
    <Pressable
      style={({ pressed }) => [
        variant === 'primary'
          ? tone === 'auth'
            ? compact
              ? styles.onboardingNavPrimary
              : styles.authPrimaryButton
            : styles.primaryButton
          : tone === 'auth'
            ? compact
              ? styles.onboardingNavSecondary
              : styles.authSecondaryButton
            : styles.secondaryButton,
        fullWidth && styles.fullWidthButton,
        pressed && !disabled ? styles.buttonPressed : undefined,
        disabled ? styles.secondaryButtonDisabled : undefined,
      ]}
      onPress={onPress}
      disabled={disabled}
    >
      <Text
        style={
          variant === 'primary'
            ? tone === 'auth'
              ? compact
                ? styles.onboardingNavPrimaryText
                : styles.authPrimaryButtonText
              : styles.primaryButtonText
            : tone === 'auth'
              ? compact
                ? styles.onboardingNavSecondaryText
                : styles.authSecondaryButtonText
              : styles.secondaryButtonText
        }
      >
        {title}
      </Text>
    </Pressable>
  );
}

function ContentCard({
  children,
  style,
}: {
  children: React.ReactNode;
  style?: StyleProp<ViewStyle>;
}) {
  return <View style={[styles.card, style]}>{children}</View>;
}

function AppImpl() {
  const [playfairLoaded] = useFonts({ PlayfairDisplay_400Regular });
  const insets = useSafeAreaInsets();
  const [screen, setScreen] = useState<AuthScreen>('landing');
  const [activeTab, setActiveTab] = useState<AppTab>('dashboard');
  const [signInEmail, setSignInEmail] = useState('');
  const [signInPassword, setSignInPassword] = useState('');
  const [authLoading, setAuthLoading] = useState(false);
  const [authFullscreenLoading, setAuthFullscreenLoading] = useState(false);
  const [authError, setAuthError] = useState('');

  const [step, setStep] = useState(1);
  const [firstName, setFirstName] = useState('');
  const [lastName, setLastName] = useState('');
  const [companyEmail, setCompanyEmail] = useState('');
  const [createPassword, setCreatePassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [username, setUsername] = useState('');
  const [verificationCode, setVerificationCode] = useState('');
  const [specialization, setSpecialization] = useState<Specialization>('');
  const [operatingMarkets, setOperatingMarkets] = useState<string[]>([]);
  const [customMarketInput, setCustomMarketInput] = useState('');
  const [mainGoals, setMainGoals] = useState<string[]>([]);
  const [profileData, setProfileData] = useState<{
    fullName: string;
    username: string;
    bio: string;
    role: string;
    markets: string[];
    avatarUrl: string;
    postCount: number;
    connectionsCount: number;
    email: string;
  } | null>(null);
  const fullName = useMemo(() => `${firstName.trim()} ${lastName.trim()}`.trim(), [firstName, lastName]);
  const [showComposer, setShowComposer] = useState(false);
  /** When true with `showComposer`, Home shows full-screen tweet-style compose instead of the operations menu sheet. */
  const [composerHomeMode, setComposerHomeMode] = useState(false);
  const [composeDraft, setComposeDraft] = useState('');
  const {
    COMMUNITY_CATEGORIES,
    friendsMenuOpen,
    setFriendsMenuOpen,
    drawerMounted,
    setDrawerMounted,
    myCommunities,
    discoverCommunities,
    activeCommunityId,
    activeCommunity,
    showCreateCommunityModal,
    createCommunityStep,
    setCreateCommunityStep,
    newCommunityCategory,
    setNewCommunityCategory,
    newCommunityVisibility,
    setNewCommunityVisibility,
    newCommunityName,
    setNewCommunityName,
    newCommunityDescription,
    setNewCommunityDescription,
    openCommunitiesDrawer,
    closeCommunitiesDrawer,
    selectCommunity,
    goToAllCommunities,
    leaveActiveCommunity,
    joinActiveCommunity,
    joinDiscoveredCommunity,
    openCreateCommunityModal,
    closeCreateCommunityModal,
    createCommunity,
  } = useCommunities();
  const [showCircleHub, setShowCircleHub] = useState(false);
  const [circleSearch, setCircleSearch] = useState('');
  const [friendSearch, setFriendSearch] = useState('');
  const [inboxSubTab, setInboxSubTab] = useState<InboxSubTab>('notifications');
  const [inboxSearch, setInboxSearch] = useState('');
  const [inboxChatFilter, setInboxChatFilter] = useState<InboxChatFilter>('professionals');
  const [hasUnreadInboxNotifications, setHasUnreadInboxNotifications] = useState(true);
  const [inboxOpenChatRequest, setInboxOpenChatRequest] = useState<{
    name: string;
    nonce: number;
  } | null>(null);
  const clearInboxOpenChatRequest = useCallback(() => {
    setInboxOpenChatRequest(null);
  }, []);
  const [operationsSubTab, setOperationsSubTab] = useState<OperationsSubTab>('properties');
  const [operationsPropertySearch, setOperationsPropertySearch] = useState('');
  const [operationsProperties, setOperationsProperties] = useState<OperationsProperty[]>(
    INITIAL_OPERATIONS_PROPERTIES,
  );
  const [requestCreateTrigger, setRequestCreateTrigger] = useState(0);
  const [selectedOperationsPropertyId, setSelectedOperationsPropertyId] = useState<string | null>(
    null,
  );
  const [showAddPropertyFlow, setShowAddPropertyFlow] = useState(false);
  const [addPropertyStep, setAddPropertyStep] = useState(1);
  const [draftUseCases, setDraftUseCases] = useState<PropertyUseCaseId[]>([]);
  const [propertyDraft, setPropertyDraft] = useState<PropertyDraft>(EMPTY_PROPERTY_DRAFT);
  const [editingPropertyId, setEditingPropertyId] = useState<string | null>(null);
  const [profileSubTab, setProfileSubTab] = useState<ProfileSubTab>('posts');
  const [feedSuccessLiked, setFeedSuccessLiked] = useState(false);
  const [profilePost0Liked, setProfilePost0Liked] = useState(false);
  const [profilePost1Liked, setProfilePost1Liked] = useState(false);
  const [isDarkMode, setIsDarkMode] = useState(false);
  const hasActiveCommunity = Boolean(activeCommunityId);
  const parseNumeric = (value: string): number | null => {
    const raw = String(value ?? '').trim();
    if (!raw) return null;
    const n = Number(raw);
    return Number.isFinite(n) ? n : null;
  };

  const totalSteps = 3;
  const isFinalStep = step === totalSteps;
  const tabFade = useRef(new Animated.Value(1)).current;
  const fabScale = useRef(new Animated.Value(1)).current;
  const homeComposeProgress = useRef(new Animated.Value(0)).current;
  const drawerTranslateX = useRef(new Animated.Value(-DRAWER_WIDTH)).current;
  const drawerBackdropOpacity = useRef(new Animated.Value(0)).current;
  const tabBarProgress = useSharedValue(1);
  const tabBarHiddenShared = useSharedValue(false);
  const feedLastOffsetShared = useSharedValue(0);
  const [tabBarCollapsed, setTabBarCollapsed] = useState(false);
  const [homeHeaderCollapsed, setHomeHeaderCollapsed] = useState(false);

  const onboardingPrevStepRef = useRef(0);
  const onboardingContentOpacity = useRef(new Animated.Value(0)).current;
  const onboardingContentTranslateX = useRef(new Animated.Value(0)).current;
  const onboardingProgressFill = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    setAuthError('');
    if (screen === 'signup') {
      setFirstName('');
      setLastName('');
      setCompanyEmail('');
      setCreatePassword('');
      setConfirmPassword('');
      setUsername('');
      setVerificationCode('');
    }
    if (screen === 'onboarding') {
      setStep(1);
    }
  }, [screen]);

  const handleSignIn = async () => {
    try {
      setAuthLoading(true);
      setAuthFullscreenLoading(true);
      setAuthError('');
      await signInWithIdentifier(signInEmail, signInPassword);
      setScreen('app');
    } catch {
      setAuthError('Invalid Credentials');
    } finally {
      setAuthLoading(false);
      setAuthFullscreenLoading(false);
    }
  };

  const mapSignUpError = (message?: string) => {
    const msg = (message || '').toLowerCase();
    if (msg.includes('already registered') || msg.includes('already been registered')) {
      return 'This email is already used. Try signing in instead.';
    }
    if (msg.includes('password') && (msg.includes('weak') || msg.includes('length') || msg.includes('least'))) {
      return 'Password is too weak. Use at least 8 characters with letters and numbers.';
    }
    return message || 'Unable to create account';
  };

  const nameContinueDisabled = useMemo(() => {
    if (!firstName.trim()) return true;
    if (!lastName.trim()) return true;
    return false;
  }, [firstName, lastName]);

  const signUpSubmitDisabled = useMemo(() => {
    if (!companyEmail.trim()) return true;
    if (createPassword.trim().length < 8) return true;
    if (createPassword !== confirmPassword) return true;
    return false;
  }, [companyEmail, createPassword, confirmPassword]);

  const verifyCodeDisabled = useMemo(() => verificationCode.trim().length < 8, [verificationCode]);
  const usernameSubmitDisabled = useMemo(() => username.trim().length < 3, [username]);

  const onboardingNextDisabled = useMemo(() => {
    if (step === 1) return !specialization;
    if (step === 3) return mainGoals.length === 0 || mainGoals.length > 2;
    return false;
  }, [step, specialization, mainGoals.length]);

  const handleSignUpNameContinue = () => {
    if (nameContinueDisabled) return;
    setAuthError('');
    setScreen('signupCredentials');
  };

  const handleSignUpCreate = async () => {
    if (signUpSubmitDisabled) return;
    setAuthError('');
    try {
      setAuthLoading(true);
      await signUpCoreAccount({
        email: companyEmail,
        password: createPassword,
      });
      setScreen('signupCode');
      setAuthError('Verification code sent to your email.');
    } catch (e: any) {
      setAuthError(mapSignUpError(e?.message || 'Unable to create account'));
    } finally {
      setAuthLoading(false);
    }
  };

  const handleVerifyCode = async () => {
    if (verifyCodeDisabled) return;
    setAuthError('');
    try {
      setAuthLoading(true);
      await verifySignUpEmailCode(companyEmail, verificationCode);
      setScreen('signupUsername');
      setAuthError('');
    } catch (e: any) {
      setAuthError(mapSignUpError(e?.message || 'Invalid or expired verification code.'));
    } finally {
      setAuthLoading(false);
    }
  };

  const handleResendVerificationCode = async () => {
    if (!companyEmail.trim()) return;
    setAuthError('');
    try {
      setAuthLoading(true);
      await resendSignUpVerificationCode(companyEmail);
      setAuthError('Code sent again. Please check your email.');
    } catch (e: any) {
      setAuthError(mapSignUpError(e?.message || 'Unable to resend verification code.'));
    } finally {
      setAuthLoading(false);
    }
  };

  const handleUsernameSubmit = async () => {
    if (usernameSubmitDisabled) return;
    setAuthError('');
    try {
      setAuthLoading(true);
      const available = await isUsernameAvailable(username);
      if (!available) {
        setAuthError('Username is already taken. Try another one.');
        return;
      }
      await setUsernameForCurrentUser(username, fullName);
      setScreen('app');
    } catch (e: any) {
      setAuthError(mapSignUpError(e?.message || 'Unable to set username.'));
    } finally {
      setAuthLoading(false);
    }
  };

  const handleCheckUsernameAvailability = async (value: string) => {
    try {
      return await isUsernameAvailable(value);
    } catch {
      return false;
    }
  };

  const handleOnboardingNext = async () => {
    if (onboardingNextDisabled) return;
    setAuthError('');

    if (step < totalSteps) {
      setStep((prev) => prev + 1);
      return;
    }

    try {
      setAuthLoading(true);
      const markets = customMarketInput.trim()
        ? [...operatingMarkets, customMarketInput.trim()]
        : operatingMarkets;
      await saveOnboardingDetails({
        role: specialization,
        operatingMarkets: markets,
        marketOther: customMarketInput,
        mainGoals,
      });
    } catch {
      // If email confirmation is pending and no auth session exists yet, save will happen later.
    } finally {
      setAuthLoading(false);
      setScreen('app');
    }
  };

  const saveProfileCompletion = useCallback(
    async (fields: { fullName?: string; bio?: string; role?: string; markets?: string[] }) => {
      const {
        data: { user },
      } = await supabase.auth.getUser();
      if (!user) return;

      const updates: Record<string, unknown> = {};
      if (typeof fields.fullName === 'string') updates.full_name = fields.fullName.trim();
      if (typeof fields.bio === 'string') updates.bio = fields.bio.trim();
      if (typeof fields.role === 'string') updates.role = fields.role.trim();
      if (Array.isArray(fields.markets)) updates.operating_markets = fields.markets;

      if (Object.keys(updates).length === 0) return;

      const { error } = await supabase.from('profiles').update(updates).eq('id', user.id);
      if (error) throw error;

      setProfileData((prev) => ({
        fullName: fields.fullName ?? prev?.fullName ?? '',
        username: prev?.username ?? '',
        bio: fields.bio ?? prev?.bio ?? '',
        role: fields.role ?? prev?.role ?? '',
        markets: fields.markets ?? prev?.markets ?? [],
        avatarUrl: prev?.avatarUrl ?? '',
        postCount: prev?.postCount ?? 0,
        connectionsCount: prev?.connectionsCount ?? 0,
        email: prev?.email ?? companyEmail,
      }));

      if (fields.fullName) {
        const [first, ...rest] = fields.fullName.trim().split(/\s+/);
        setFirstName(first || '');
        setLastName(rest.join(' '));
      }
      if (fields.role) setSpecialization(fields.role as Specialization);
    },
    [companyEmail],
  );

  const loadMyProfile = useCallback(async () => {
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) return;

    const profileRes = await supabase.from('profiles').select('*').eq('id', user.id).maybeSingle();
    const profile = (profileRes.data ?? {}) as Record<string, any>;

    let resolvedPostCount = Number(profile.posts_count ?? 0);
    try {
      const postsRes = await supabase
        .from('posts')
        .select('id', { count: 'exact', head: true })
        .eq('author_id', user.id);
      if (!postsRes.error && typeof postsRes.count === 'number') {
        resolvedPostCount = postsRes.count;
      }
    } catch {
      // keep fallback profile.posts_count
    }

    setProfileData({
      fullName: String(profile.full_name ?? '').trim(),
      username: String(profile.username ?? '').trim().toLowerCase(),
      bio: String(profile.bio ?? profile.about ?? '').trim(),
      role: String(profile.role ?? '').trim(),
      markets: Array.isArray(profile.operating_markets)
        ? profile.operating_markets.filter((m: unknown) => typeof m === 'string')
        : [],
      avatarUrl: String(profile.avatar_url ?? '').trim(),
      postCount: Number.isFinite(resolvedPostCount) ? resolvedPostCount : 0,
      connectionsCount: Number(profile.connections_count ?? 0) || 0,
      email: String(profile.email ?? user.email ?? ''),
    });
  }, []);

  useEffect(() => {
    if (screen !== 'app') return;
    loadMyProfile();
  }, [screen, loadMyProfile]);

  useEffect(() => {
    Animated.sequence([
      Animated.timing(tabFade, {
        toValue: 0,
        duration: 120,
        useNativeDriver: true,
      }),
      Animated.timing(tabFade, {
        toValue: 1,
        duration: 180,
        easing: Easing.out(Easing.quad),
        useNativeDriver: true,
      }),
    ]).start();
  }, [activeTab, tabFade]);

  const fabPressIn = () => {
    Animated.spring(fabScale, {
      toValue: 0.88,
      friction: 6,
      tension: 320,
      useNativeDriver: true,
    }).start();
  };

  const fabPressOut = () => {
    Animated.spring(fabScale, {
      toValue: 1,
      friction: 5,
      tension: 240,
      useNativeDriver: true,
    }).start();
  };

  useEffect(() => {
    if (!showComposer || !composerHomeMode) {
      return;
    }
    homeComposeProgress.setValue(0);
    Animated.spring(homeComposeProgress, {
      toValue: 1,
      friction: 9,
      tension: 56,
      useNativeDriver: true,
    }).start();
  }, [showComposer, composerHomeMode]);

  const closeHomeComposer = () => {
    Animated.timing(homeComposeProgress, {
      toValue: 0,
      duration: 240,
      easing: Easing.out(Easing.cubic),
      useNativeDriver: true,
    }).start(({ finished }) => {
      if (finished) {
        setShowComposer(false);
        setComposerHomeMode(false);
        setComposeDraft('');
      }
    });
  };

  useEffect(() => {
    if (friendsMenuOpen) {
      if (!drawerMounted) {
        setDrawerMounted(true);
        drawerTranslateX.setValue(-DRAWER_WIDTH);
        drawerBackdropOpacity.setValue(0);
        Animated.parallel([
          Animated.timing(drawerTranslateX, {
            toValue: 0,
            duration: DRAWER_ANIM_MS,
            easing: Easing.out(Easing.cubic),
            useNativeDriver: true,
          }),
          Animated.timing(drawerBackdropOpacity, {
            toValue: 1,
            duration: DRAWER_ANIM_MS,
            easing: Easing.out(Easing.quad),
            useNativeDriver: true,
          }),
        ]).start();
      }
      return;
    }

    if (!drawerMounted) return;

    Animated.parallel([
      Animated.timing(drawerTranslateX, {
        toValue: -DRAWER_WIDTH,
        duration: DRAWER_ANIM_MS,
        easing: Easing.in(Easing.cubic),
        useNativeDriver: true,
      }),
      Animated.timing(drawerBackdropOpacity, {
        toValue: 0,
        duration: DRAWER_ANIM_MS,
        easing: Easing.in(Easing.quad),
        useNativeDriver: true,
      }),
    ]).start(({ finished }) => {
      if (finished) setDrawerMounted(false);
    });
  }, [friendsMenuOpen, drawerMounted, drawerBackdropOpacity, drawerTranslateX]);

  useEffect(() => {
    drawerTranslateX.stopAnimation();
    drawerBackdropOpacity.stopAnimation();

    setShowComposer(false);
    setComposerHomeMode(false);
    setComposeDraft('');
    setShowCircleHub(false);
    setFriendsMenuOpen(false);
    setDrawerMounted(false);
    closeCreateCommunityModal();
    drawerTranslateX.setValue(-DRAWER_WIDTH);
    drawerBackdropOpacity.setValue(0);
  }, [activeTab, closeCreateCommunityModal, drawerBackdropOpacity, drawerTranslateX, setFriendsMenuOpen, setDrawerMounted]);

  useEffect(() => {
    if (activeTab !== 'profile') {
      setProfileSubTab('posts');
    }
  }, [activeTab]);

  useEffect(() => {
    if (activeTab !== 'operations') {
      setOperationsSubTab('properties');
      setOperationsPropertySearch('');
      setSelectedOperationsPropertyId(null);
      setShowAddPropertyFlow(false);
      setAddPropertyStep(1);
      setDraftUseCases([]);
      setPropertyDraft(EMPTY_PROPERTY_DRAFT);
      setEditingPropertyId(null);
    }
  }, [activeTab]);

  useEffect(() => {
    if (Platform.OS !== 'web') return;
    const html = document.documentElement;
    const body = document.body;
    const previousHtmlOverscrollX = html.style.overscrollBehaviorX;
    const previousBodyOverscrollX = body.style.overscrollBehaviorX;
    const previousBodyTouchAction = body.style.touchAction;
    html.style.overscrollBehaviorX = 'none';
    body.style.overscrollBehaviorX = 'none';
    // Keep vertical scrolling intact while preventing sideways browser swipe actions.
    body.style.touchAction = 'pan-y';
    return () => {
      html.style.overscrollBehaviorX = previousHtmlOverscrollX;
      body.style.overscrollBehaviorX = previousBodyOverscrollX;
      body.style.touchAction = previousBodyTouchAction;
    };
  }, []);

  useEffect(() => {
    // Always show navbar outside feed-style scrolling screens.
    if (activeTab !== 'dashboard') {
      setTabBarCollapsed(false);
      setHomeHeaderCollapsed(false);
      tabBarHiddenShared.value = false;
      feedLastOffsetShared.value = 0;
      tabBarProgress.value = withTiming(1, { duration: 180 });
    }
  }, [activeTab, feedLastOffsetShared, tabBarHiddenShared, tabBarProgress]);

  const syncChromeCollapsed = useCallback((collapsed: boolean) => {
    setTabBarCollapsed(collapsed);
    setHomeHeaderCollapsed(collapsed);
  }, []);

  const handleMainScroll = useAnimatedScrollHandler(
    {
      onScroll: (event) => {
        if (activeTab !== 'dashboard') return;
        const nextOffset = event.contentOffset.y;
        const clampedOffset = Math.max(0, nextOffset);
        const delta = clampedOffset - feedLastOffsetShared.value;
        feedLastOffsetShared.value = clampedOffset;

        if (clampedOffset < 14) {
          if (tabBarHiddenShared.value) {
            tabBarHiddenShared.value = false;
            tabBarProgress.value = withTiming(1, { duration: 170 });
            runOnJS(syncChromeCollapsed)(false);
          }
          return;
        }

        if (delta > 7 && clampedOffset > 40 && !tabBarHiddenShared.value) {
          tabBarHiddenShared.value = true;
          tabBarProgress.value = withTiming(0, { duration: 190 });
          runOnJS(syncChromeCollapsed)(true);
        } else if (delta < -7 && tabBarHiddenShared.value) {
          tabBarHiddenShared.value = false;
          tabBarProgress.value = withTiming(1, { duration: 170 });
          runOnJS(syncChromeCollapsed)(false);
        }
      },
    },
    [activeTab, syncChromeCollapsed],
  );

  const dashboardContentBottomPad = tabBarCollapsed ? Math.max(insets.bottom + 12, 20) : DASHBOARD_TAB_BAR_SLOT;
  /** Tight to home indicator on iOS — avoids a pale band between feed and tab chrome. */
  const tabBarBottomOffset = insets.bottom > 0 ? Math.max(insets.bottom + 2, 8) : 10;
  const fabBottomOffset = tabBarCollapsed ? Math.max(18, insets.bottom + 10) : Math.max(74, DASHBOARD_TAB_BAR_SLOT - 4);

  const appShellBg = useMemo(() => {
    if (isDarkMode) return '#0F172A';
    if (activeTab === 'inbox') return '#FFFFFF';
    return '#EEF2FF';
  }, [isDarkMode, activeTab]);

  const tabBarAnimatedStyle = useAnimatedStyle(() => ({
    opacity: tabBarProgress.value,
    transform: [
      {
        translateY: interpolate(tabBarProgress.value, [0, 1], [96, 0], Extrapolation.CLAMP),
      },
    ],
  }));
  /** Fades and slides the search strip; padding below collapses in sync via `dashboardNoCommunityPadStyle`. */
  const homeTopStripShellStyle = useAnimatedStyle(() => {
    const p = tabBarProgress.value;
    return {
      opacity: p,
      transform: [
        {
          translateY: interpolate(p, [0, 1], [-HOME_TOP_INSET, 0], Extrapolation.CLAMP),
        },
      ],
    };
  });

  /** When the header hides, top inset goes to 0 so the feed is full-bleed with no empty band. */
  const dashboardNoCommunityPadStyle = useAnimatedStyle(() => ({
    paddingTop: interpolate(tabBarProgress.value, [0, 1], [0, HOME_TOP_INSET], Extrapolation.CLAMP),
  }));

  useEffect(() => {
    if (screen !== 'onboarding') {
      onboardingContentOpacity.stopAnimation();
      onboardingContentTranslateX.stopAnimation();
      onboardingProgressFill.stopAnimation();
      onboardingPrevStepRef.current = 0;
      return;
    }

    const prev = onboardingPrevStepRef.current;
    if (prev === step && prev !== 0) {
      return;
    }

    const targetPct = (step / totalSteps) * 100;

    const animateContent = (fromX: number) => {
      onboardingContentOpacity.setValue(0);
      onboardingContentTranslateX.setValue(fromX);
      Animated.parallel([
        Animated.timing(onboardingContentOpacity, {
          toValue: 1,
          duration: ONBOARDING_STEP_ANIM_MS,
          easing: Easing.out(Easing.cubic),
          useNativeDriver: true,
        }),
        Animated.timing(onboardingContentTranslateX, {
          toValue: 0,
          duration: ONBOARDING_STEP_ANIM_MS,
          easing: Easing.out(Easing.cubic),
          useNativeDriver: true,
        }),
      ]).start();
    };

    if (prev === 0) {
      onboardingProgressFill.setValue(0);
      Animated.timing(onboardingProgressFill, {
        toValue: targetPct,
        duration: ONBOARDING_PROGRESS_ANIM_MS,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: false,
      }).start();
      animateContent(14);
    } else if (prev !== step) {
      const forward = step > prev;
      Animated.timing(onboardingProgressFill, {
        toValue: targetPct,
        duration: ONBOARDING_PROGRESS_ANIM_MS,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: false,
      }).start();
      animateContent(forward ? 26 : -26);
    }

    onboardingPrevStepRef.current = step;
  }, [step, screen]);
  const openCircleHub = () => setShowCircleHub(true);
  const userInitials = useMemo(() => {
    const base = profileData?.fullName || fullName || 'Sterling Hollow';
    return base
      .split(' ')
      .map((part) => part[0])
      .filter(Boolean)
      .slice(0, 2)
      .join('');
  }, [profileData?.fullName, fullName]);

  const profileHandleSlug = useMemo(() => {
    const seed = profileData?.username || profileData?.fullName || fullName || 'sterlingmember';
    const raw = seed
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '')
      .slice(0, 18);
    return raw || 'sterlingmember';
  }, [profileData?.username, profileData?.fullName, fullName]);

  const filteredOperationsProperties = useMemo(() => {
    const q = operationsPropertySearch.trim().toLowerCase();
    if (!q) return operationsProperties;
    return operationsProperties.filter(
      (p) =>
        p.name.toLowerCase().includes(q) ||
        p.address.toLowerCase().includes(q),
    );
  }, [operationsPropertySearch, operationsProperties]);
  const selectedOperationsProperty = useMemo(
    () => operationsProperties.find((p) => p.id === selectedOperationsPropertyId) ?? null,
    [operationsProperties, selectedOperationsPropertyId],
  );
  const openCreatePropertyFlow = () => {
    setEditingPropertyId(null);
    setDraftUseCases([]);
    setPropertyDraft(EMPTY_PROPERTY_DRAFT);
    setAddPropertyStep(1);
    setShowAddPropertyFlow(true);
  };
  const openEditPropertyFlow = (p: OperationsProperty) => {
    setEditingPropertyId(p.id);
    setDraftUseCases(p.useCases);
    setPropertyDraft((prev) => ({
      ...prev,
      ...EMPTY_PROPERTY_DRAFT,
      name: p.name,
      address: p.address,
      streetAddress: p.address,
      status: p.status || '',
      propertyType: p.propertyType || '',
      notes: p.notes || '',
    }));
    setAddPropertyStep(1);
    setShowAddPropertyFlow(true);
  };
  const closeAddPropertyFlow = () => {
    setShowAddPropertyFlow(false);
    setAddPropertyStep(1);
    setDraftUseCases([]);
    setPropertyDraft(EMPTY_PROPERTY_DRAFT);
    setEditingPropertyId(null);
  };

  const loadUserProperties = useCallback(async () => {
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) return;
    const { data, error } = await supabase
      .from('user_properties')
      .select('*')
      .eq('user_id', user.id)
      .order('created_at', { ascending: false });
    if (error) {
      console.error('Failed to load user properties (full):', {
        message: error.message,
        code: error.code,
        details: error.details,
        hint: error.hint,
      });
      return;
    }
    const mapped: OperationsProperty[] = (data ?? []).map((row: any) => {
      const imageFromImageUrl = typeof row.image_url === 'string' ? row.image_url.trim() : '';
      const imageFromPhotos =
        Array.isArray(row.photos) && row.photos.length > 0 && typeof row.photos[0] === 'string'
          ? String(row.photos[0]).trim()
          : typeof row.photos === 'string'
            ? row.photos.trim()
            : '';
      return {
        id: String(row.id),
        name: String(row.name ?? 'Untitled Property'),
        address: String(row.address ?? ''),
        status: typeof row.status === 'string' ? row.status : undefined,
        useCases: Array.isArray(row.use_cases)
          ? row.use_cases.filter((x: unknown) => typeof x === 'string')
          : [],
        propertyType: typeof row.property_type === 'string' ? row.property_type : undefined,
        notes: typeof row.notes === 'string' ? row.notes : undefined,
        beds: typeof row.beds === 'number' ? row.beds : undefined,
        baths: typeof row.baths === 'number' ? row.baths : undefined,
        sqft: typeof row.sqft === 'number' ? row.sqft : undefined,
        yearBuilt: typeof row.year_built === 'number' ? row.year_built : undefined,
        imageUrl: imageFromImageUrl || imageFromPhotos || undefined,
        updatedAt: typeof row.updated_at === 'string' ? row.updated_at : undefined,
      };
    });
    setOperationsProperties(mapped);
  }, []);

  useEffect(() => {
    if (screen !== 'app') return;
    loadUserProperties();
  }, [screen, loadUserProperties]);

  useEffect(() => {
    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, session) => {
      if (screen === 'app' && session?.user) {
        loadUserProperties();
      }
    });
    return () => {
      subscription.unsubscribe();
    };
  }, [screen, loadUserProperties]);

  const savePropertyDraft = async () => {
    const safeTrim = (value: unknown) => (typeof value === 'string' ? value.trim() : '');
    const makeUniquePropertyId = () => {
      if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
        return crypto.randomUUID();
      }
      return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (c) => {
        const r = Math.floor(Math.random() * 16);
        const v = c === 'x' ? r : (r & 0x3) | 0x8;
        return v.toString(16);
      });
    };
    let mergedDraft = propertyDraft;
    const addressLookup = safeTrim(propertyDraft.address);
    if (addressLookup) {
      try {
        const details = await getOrFetchPropertyData(addressLookup);
        if (details) {
          mergedDraft = {
            ...propertyDraft,
            address: propertyDraft.address || addressLookup,
            streetAddress: propertyDraft.streetAddress || propertyDraft.address || addressLookup,
            beds: propertyDraft.beds || (details.beds ? String(details.beds) : ''),
            baths: propertyDraft.baths || (details.baths ? String(details.baths) : ''),
            sqft: propertyDraft.sqft || (details.sqft ? String(details.sqft) : ''),
            propertyType: propertyDraft.propertyType || details.propertyType || '',
            listingPrice:
              propertyDraft.listingPrice ||
              (details.zestimate && Number.isFinite(details.zestimate)
                ? String(Math.round(details.zestimate))
                : ''),
          };
          setPropertyDraft(mergedDraft);
        }
      } catch {
        // keep manual values if RealEstateAPI enrichment fails
      }
    }
    const name = safeTrim(mergedDraft.name) || 'Untitled Property';
    const address = safeTrim(mergedDraft.address) || 'Address not set';
    const baseId = editingPropertyId || makeUniquePropertyId();
    const next: OperationsProperty = {
      id: baseId,
      name,
      address,
      status: safeTrim(mergedDraft.status) || undefined,
      useCases: draftUseCases,
      propertyType: safeTrim(mergedDraft.propertyType),
      notes: safeTrim(mergedDraft.notes),
      beds: parseNumeric(safeTrim(mergedDraft.beds)) ?? undefined,
      baths: parseNumeric(safeTrim(mergedDraft.baths)) ?? undefined,
      sqft: parseNumeric(safeTrim(mergedDraft.sqft)) ?? undefined,
      imageUrl: safeTrim(mergedDraft.photos) || undefined,
    };

    let didPersistToDb = false;
    try {
      const {
        data: { user },
      } = await supabase.auth.getUser();
      if (user) {
        const payload = {
          id: next.id,
          user_id: user.id,
          name: next.name,
          address: next.address,
          street_address: safeTrim(mergedDraft.streetAddress) || null,
          city: safeTrim(mergedDraft.city) || null,
          state: safeTrim(mergedDraft.state) || null,
          zip_code: safeTrim(mergedDraft.zipCode) || null,
          unit_apt: safeTrim(mergedDraft.unitApt) || null,
          status: next.status || null,
          property_type: next.propertyType || null,
          beds: parseNumeric(safeTrim(mergedDraft.beds)),
          baths: parseNumeric(safeTrim(mergedDraft.baths)),
          sqft: parseNumeric(safeTrim(mergedDraft.sqft)),
          notes: next.notes || null,
          image_url: safeTrim(mergedDraft.photos) || null,
          photos: safeTrim(mergedDraft.photos) ? [safeTrim(mergedDraft.photos)] : null,
        };
        const { error } = await supabase.from('user_properties').upsert(payload, { onConflict: 'id' });
        if (error) {
          console.error('Failed to persist property (full):', {
            message: error.message,
            code: error.code,
            details: error.details,
            hint: error.hint,
            payload,
          });
        } else {
          didPersistToDb = true;
        }
      } else {
        console.error('Failed to persist property: no authenticated user session');
      }
    } catch (e) {
      console.error('Failed to persist property (exception):', e);
    }

    setOperationsProperties((prev) => {
      if (editingPropertyId) {
        return prev.map((x) => (x.id === editingPropertyId ? next : x));
      }
      const alreadyExists = prev.some((x) => x.id === baseId);
      if (alreadyExists) {
        return [{ ...next, id: makeUniquePropertyId() }, ...prev];
      }
      return [next, ...prev];
    });
    if (didPersistToDb) {
      await loadUserProperties();
    }
    setShowAddPropertyFlow(false);
    setAddPropertyStep(1);
    setDraftUseCases([]);
    setPropertyDraft(EMPTY_PROPERTY_DRAFT);
    setEditingPropertyId(null);
  };

  const persistPropertyDetailEdits = useCallback(
    async (params: {
      propertyId: string;
      address?: string;
      propertyType?: string;
      beds?: string;
      baths?: string;
      sqft?: string;
      yearBuilt?: string;
      imageUri?: string;
    }) => {
      try {
        const {
          data: { user },
        } = await supabase.auth.getUser();
        if (!user) return false;
        const payloadBase: Record<string, any> = {};
        if (typeof params.address === 'string') payloadBase.address = params.address.trim() || null;
        if (typeof params.propertyType === 'string') payloadBase.property_type = params.propertyType.trim() || null;
        if (typeof params.beds === 'string') payloadBase.beds = parseNumeric(params.beds.trim());
        if (typeof params.baths === 'string') payloadBase.baths = parseNumeric(params.baths.trim());
        if (typeof params.sqft === 'string') payloadBase.sqft = parseNumeric(params.sqft.trim());
        const yearBuilt = typeof params.yearBuilt === 'string' ? parseNumeric(params.yearBuilt.trim()) : null;
        const imageUri = typeof params.imageUri === 'string' ? params.imageUri.trim() : '';
        const attempts: Record<string, any>[] = [
          {
            ...payloadBase,
            ...(yearBuilt !== null ? { year_built: yearBuilt } : {}),
            ...(imageUri ? { image_url: imageUri } : {}),
            ...(imageUri ? { photos: [imageUri] } : {}),
          },
          {
            ...payloadBase,
            ...(yearBuilt !== null ? { year_built: yearBuilt } : {}),
            ...(imageUri ? { photos: [imageUri] } : {}),
          },
          {
            ...payloadBase,
            ...(yearBuilt !== null ? { year_built: yearBuilt } : {}),
            ...(imageUri ? { photos: imageUri } : {}),
          },
          payloadBase,
        ];
        let persisted = false;
        for (const payload of attempts) {
          const { error } = await supabase
            .from('user_properties')
            .update(payload)
            .eq('user_id', user.id)
            .eq('id', params.propertyId);
          if (!error) {
            persisted = true;
            break;
          }
          const code = String(error.code ?? '');
          if (code !== 'PGRST204' && code !== '42703') {
            console.error('Failed to persist detail edits:', {
              message: error.message,
              code: error.code,
              details: error.details,
              hint: error.hint,
              payload,
            });
            return false;
          }
        }
        if (!persisted) return false;
        setOperationsProperties((prev) =>
          prev.map((property) =>
            property.id === params.propertyId
              ? {
                  ...property,
                  address:
                    typeof params.address === 'string' && params.address.trim()
                      ? params.address.trim()
                      : property.address,
                  propertyType:
                    typeof params.propertyType === 'string' && params.propertyType.trim()
                      ? params.propertyType.trim()
                      : property.propertyType,
                  imageUrl:
                    typeof params.imageUri === 'string' && params.imageUri.trim()
                      ? params.imageUri.trim()
                      : property.imageUrl,
                }
              : property,
          ),
        );
        await loadUserProperties();
        return true;
      } catch (error) {
        console.error('Failed to persist detail edits (exception):', error);
        return false;
      }
    },
    [loadUserProperties],
  );

  const renderOperationsTopStrip = ({
    operationsSearch,
    setOperationsSearch,
    filterLabel,
    onPressFilter,
    isSelectionMode,
    selectedCount,
    onCancelSelection,
    onDeleteSelection,
  }: {
    operationsSearch: string;
    setOperationsSearch: (value: string) => void;
    filterLabel: string;
    onPressFilter: () => void;
    isSelectionMode: boolean;
    selectedCount: number;
    onCancelSelection: () => void;
    onDeleteSelection: () => void;
  }) => (
    <OperationsTopStrip
      styles={styles}
      openFriendsDrawer={openCommunitiesDrawer}
      operationsSubTab={operationsSubTab}
      setOperationsSubTab={(tab) => {
        setOperationsSubTab(tab);
        if (tab !== 'properties') setSelectedOperationsPropertyId(null);
      }}
      operationsSearch={operationsSearch}
      setOperationsSearch={setOperationsSearch}
      filterLabel={filterLabel}
      onPressFilter={onPressFilter}
      isSelectionMode={isSelectionMode}
      selectedCount={selectedCount}
      onCancelSelection={onCancelSelection}
      onDeleteSelection={onDeleteSelection}
    />
  );

  const renderDashboardTab = () => (
    <HomeScreen
      styles={styles}
      openCommunitiesDrawer={openCommunitiesDrawer}
      homeListScrollHandler={handleMainScroll}
      ContentCard={ContentCard}
      feedSuccessLiked={feedSuccessLiked}
      setFeedSuccessLiked={setFeedSuccessLiked}
      activeCommunityName={activeCommunity?.name ?? 'All Communities'}
      activeCommunityMemberCount={activeCommunity?.memberCount ?? null}
      activeCommunityDescription={activeCommunity?.description ?? ''}
      activeCommunityAvatarUri={activeCommunity?.avatarUri ?? ''}
      activeCommunityBannerUri={activeCommunity?.bannerUri ?? ''}
      activeCommunityJoined={Boolean(
        activeCommunity?.id && myCommunities.some((community) => community.id === activeCommunity.id),
      )}
      myCommunities={myCommunities}
      discoverCommunities={discoverCommunities}
      onJoinDiscoveredCommunity={joinDiscoveredCommunity}
      onSelectCommunityFromFeed={selectCommunity}
      onBackToAllCommunities={goToAllCommunities}
      onLeaveActiveCommunity={leaveActiveCommunity}
      onJoinActiveCommunity={joinActiveCommunity}
      showComposer={showComposer}
      composerHomeMode={composerHomeMode}
      homeComposeProgress={homeComposeProgress}
      composeDraft={composeDraft}
      setComposeDraft={setComposeDraft}
      userInitials={userInitials}
      closeHomeComposer={closeHomeComposer}
    />
  );

  const renderInboxTab = () => {
    const InboxContentCard = ({ children }: { children: React.ReactNode }) => (
      <View style={[styles.card, { backgroundColor: isDarkMode ? '#0F172A' : '#FFFFFF' }]}>{children}</View>
    );
    return (
      <View style={{ flex: 1, minHeight: 0, gap: 0 }}>
        <InboxTopStrip
          styles={styles}
          openFriendsDrawer={openCommunitiesDrawer}
          inboxSubTab={inboxSubTab}
          setInboxSubTab={setInboxSubTab}
          inboxSearch={inboxSearch}
          setInboxSearch={setInboxSearch}
          inboxChatFilter={inboxChatFilter}
          onPressShowProfessionals={() => {
            setInboxSubTab('chat');
            setInboxChatFilter('professionals');
          }}
          onPressShowVendors={() => {
            setInboxSubTab('chat');
            setInboxChatFilter('vendors');
          }}
        />
        <InboxPanel
          styles={styles}
          inboxSubTab={inboxSubTab}
          setInboxSubTab={setInboxSubTab}
          inboxSearch={inboxSearch}
          inboxChatFilter={inboxChatFilter}
          ContentCard={InboxContentCard}
          openChatRequest={inboxOpenChatRequest}
          onConsumedOpenChatRequest={clearInboxOpenChatRequest}
          onHasUnreadNotificationsChange={setHasUnreadInboxNotifications}
        />
      </View>
    );
  };

  const renderOperationsTab = () => (
    <OperationsPanel
      styles={styles}
      operationsSubTab={operationsSubTab}
      setOperationsSubTab={setOperationsSubTab}
      requestCreateTrigger={requestCreateTrigger}
      operationsProperties={operationsProperties}
      operationsPropertySearch={operationsPropertySearch}
      setOperationsPropertySearch={setOperationsPropertySearch}
      filteredOperationsProperties={filteredOperationsProperties}
      selectedProperty={selectedOperationsProperty}
      setSelectedPropertyId={setSelectedOperationsPropertyId}
      openCreatePropertyFlow={openCreatePropertyFlow}
      openEditPropertyFlow={openEditPropertyFlow}
      persistPropertyDetailEdits={persistPropertyDetailEdits}
      deleteOperationsProperties={(ids) => {
        setOperationsProperties((prev) => prev.filter((p) => !ids.includes(p.id)));
        if (selectedOperationsPropertyId && ids.includes(selectedOperationsPropertyId)) {
          setSelectedOperationsPropertyId(null);
        }
        supabase.auth
          .getUser()
          .then(({ data: { user } }) => {
            if (!user) return;
            return supabase.from('user_properties').delete().eq('user_id', user.id).in('id', ids);
          })
          .then((res: any) => {
            if (res?.error) {
              console.error('Failed to delete properties (full):', {
                message: res.error.message,
                code: res.error.code,
                details: res.error.details,
                hint: res.error.hint,
              });
              return;
            }
            loadUserProperties();
          })
          .catch((err) => console.error('Failed to delete properties (exception):', err));
      }}
      propertyUseCaseLabel={PROPERTY_USE_CASE_LABEL}
      renderOperationsTopStrip={renderOperationsTopStrip}
    />
  );

  const renderProfileTab = () => (
    <ProfileStack
      styles={styles}
      profileSubTab={profileSubTab}
      setProfileSubTab={setProfileSubTab}
      displayName={profileData?.fullName || fullName || 'Sterling Hollow Member'}
      specialization={profileData?.role || specialization}
      companyEmail={profileData?.email || companyEmail}
      userInitials={userInitials}
      profileHandleSlug={profileHandleSlug}
      profilePostMeta={`${profileData?.role || specialization || 'Member'} · ${
        profileData?.markets?.[0] || 'Sterling Hollow'
      }`}
      profilePostCount={profileData?.postCount ?? 0}
      profileConnectionsCount={profileData?.connectionsCount ?? 0}
      profileBio={profileData?.bio || ''}
      profileMarkets={profileData?.markets || []}
      profileAvatarUrl={profileData?.avatarUrl || ''}
      onSaveProfileCompletion={saveProfileCompletion}
      profilePost0Liked={profilePost0Liked}
      setProfilePost0Liked={setProfilePost0Liked}
      profilePost1Liked={profilePost1Liked}
      setProfilePost1Liked={setProfilePost1Liked}
      isDarkMode={isDarkMode}
      setIsDarkMode={setIsDarkMode}
      setScreen={setScreen}
      ContentCard={ContentCard}
      AppButton={AppButton}
    />
  );

  const renderAppTab = () => {
    if (activeTab === 'dashboard') return renderDashboardTab();
    if (activeTab === 'operations') return renderOperationsTab();
    if (activeTab === 'inbox') return renderInboxTab();
    return renderProfileTab();
  };
  const isProfilePublicHero = activeTab === 'profile';

  const renderActiveTabShell = () => {
    if (activeTab === 'operations') {
      return <View style={[styles.appContentHome, styles.appContentFill]}>{renderAppTab()}</View>;
    }
    if (activeTab === 'profile') {
      return (
        <View style={[styles.appDashboardMain, styles.appContentFill, { paddingBottom: 0, backgroundColor: appShellBg }]}>
          {renderAppTab()}
        </View>
      );
    }
    if (activeTab === 'inbox') {
      return (
        <View
          style={[
            styles.appContentHome,
            styles.appContentFill,
            {
              gap: 0,
              paddingBottom: 0,
              backgroundColor: appShellBg,
            },
          ]}
        >
          {renderAppTab()}
        </View>
      );
    }
    if (activeTab === 'dashboard') {
      return (
        <Reanimated.View
          style={[
            styles.appDashboardMain,
            styles.appContentFill,
            { flex: 1, minHeight: 0 },
            hasActiveCommunity
              ? {
                  /**
                   * Community feed only: pull content behind the iOS status bar
                   * for an immersive full-bleed hero banner.
                   */
                  paddingTop: 0,
                  marginTop: -insets.top,
                }
              : dashboardNoCommunityPadStyle,
          ]}
        >
          {renderAppTab()}
        </Reanimated.View>
      );
    }
    return (
      <Reanimated.ScrollView
        contentContainerStyle={activeTab === 'profile' ? [styles.appContentHome] : styles.appContent}
        onScroll={handleMainScroll}
        scrollEventThrottle={16}
      >
        {renderAppTab()}
      </Reanimated.ScrollView>
    );
  };

  return (
    <GestureHandlerRootView style={styles.gestureRoot}>
      <BottomSheetModalProvider>
        {screen !== 'app' ? (
          <SafeAreaView style={styles.authSafeArea} edges={['top', 'bottom']}>
            <StatusBar style="dark" backgroundColor="#FFFFFF" />
            <AuthFlow
              screen={screen}
              styles={styles}
              appLogo={APP_LOGO}
              signInEmail={signInEmail}
              setSignInEmail={setSignInEmail}
              signInPassword={signInPassword}
              setSignInPassword={setSignInPassword}
              step={step}
              totalSteps={totalSteps}
              isFinalStep={isFinalStep}
              fullName={fullName}
              firstName={firstName}
              setFirstName={setFirstName}
              lastName={lastName}
              setLastName={setLastName}
              companyEmail={companyEmail}
              setCompanyEmail={setCompanyEmail}
              createPassword={createPassword}
              setCreatePassword={setCreatePassword}
              confirmPassword={confirmPassword}
              setConfirmPassword={setConfirmPassword}
              username={username}
              setUsername={setUsername}
              verificationCode={verificationCode}
              setVerificationCode={setVerificationCode}
              specialization={specialization}
              setSpecialization={setSpecialization}
              operatingMarkets={operatingMarkets}
              setOperatingMarkets={setOperatingMarkets}
              customMarketInput={customMarketInput}
              setCustomMarketInput={setCustomMarketInput}
              mainGoals={mainGoals}
              setMainGoals={setMainGoals}
              authLoading={authLoading}
              authFullscreenLoading={authFullscreenLoading}
              authError={authError}
              onSignIn={handleSignIn}
              onSignUpNameContinue={handleSignUpNameContinue}
              onSignUpCreate={handleSignUpCreate}
              onVerifyCode={handleVerifyCode}
              onResendVerificationCode={handleResendVerificationCode}
              checkUsernameAvailability={handleCheckUsernameAvailability}
              onSubmitUsername={handleUsernameSubmit}
              nameContinueDisabled={nameContinueDisabled}
              signUpSubmitDisabled={signUpSubmitDisabled}
              verifyCodeDisabled={verifyCodeDisabled}
              usernameSubmitDisabled={usernameSubmitDisabled}
              onOnboardingNext={handleOnboardingNext}
              onboardingNextDisabled={onboardingNextDisabled}
              setStep={setStep}
              setScreen={setScreen}
              onboardingContentOpacity={onboardingContentOpacity}
              onboardingContentTranslateX={onboardingContentTranslateX}
              onboardingProgressFill={onboardingProgressFill}
              playfairLoaded={playfairLoaded}
              AppButton={AppButton}
            />
          </SafeAreaView>
        ) : (
          <View
            style={{
              flex: 1,
              paddingTop:
                activeTab === 'profile' || (activeTab === 'dashboard' && showComposer && composerHomeMode)
                  ? 0
                  : insets.top,
              backgroundColor: appShellBg,
            }}
          >
            <StatusBar
              style={isProfilePublicHero ? 'light' : isDarkMode ? 'light' : 'dark'}
              translucent={isProfilePublicHero}
              backgroundColor={isProfilePublicHero ? 'transparent' : appShellBg}
            />
            <View style={[styles.appContainer, { flex: 1, backgroundColor: appShellBg }]}>
          <Animated.View
            style={[
              {
                flex: 1,
                opacity: tabFade,
                paddingBottom:
                  activeTab === 'dashboard'
                    ? showComposer && composerHomeMode
                      ? 0
                      : dashboardContentBottomPad
                    : 78,
                backgroundColor: appShellBg,
              },
            ]}
          >
            {renderActiveTabShell()}
          </Animated.View>
          {activeTab === 'dashboard' && !hasActiveCommunity && !(showComposer && composerHomeMode) && (
            <Reanimated.View
              pointerEvents={homeHeaderCollapsed ? 'none' : 'auto'}
              style={[styles.homeTopStripOverlay, homeTopStripShellStyle]}
            >
              <HomeTopStrip
                styles={styles}
                surfaceBg={appShellBg}
                openFriendsDrawer={openCommunitiesDrawer}
                openCircleHub={openCircleHub}
                friendSearch={friendSearch}
                setFriendSearch={setFriendSearch}
                homeLogo={HOME_ICON_LOGO}
              />
            </Reanimated.View>
          )}

          {(activeTab === 'dashboard' || activeTab === 'operations') &&
            !(activeTab === 'dashboard' && showComposer && composerHomeMode) && (
            <Pressable
              style={[styles.fabContainer, { bottom: fabBottomOffset }]}
              onPressIn={fabPressIn}
              onPressOut={fabPressOut}
              onPress={() => {
                if (activeTab === 'dashboard') {
                  setComposerHomeMode(true);
                  setShowComposer(true);
                } else {
                  if (operationsSubTab === 'requests') {
                    setRequestCreateTrigger((x) => x + 1);
                  } else {
                    openCreatePropertyFlow();
                  }
                }
              }}
              accessibilityRole="button"
              accessibilityLabel={
                activeTab === 'operations' ? 'Add property' : 'Create new post'
              }
            >
              <Animated.View style={[styles.fabInner, { transform: [{ scale: fabScale }] }]}>
                <LinearGradient
                  colors={['#93C5FD', '#3B82F6', '#1D4ED8']}
                  start={{ x: 0.15, y: 0 }}
                  end={{ x: 0.85, y: 1 }}
                  style={styles.fabGradient}
                >
                  <Ionicons name="add" size={21} color="#FFFFFF" />
                </LinearGradient>
              </Animated.View>
            </Pressable>
          )}

          {!(activeTab === 'dashboard' && showComposer && composerHomeMode) && (
            <Reanimated.View
              pointerEvents={tabBarCollapsed ? 'none' : 'auto'}
              style={[
                styles.tabBar,
                tabBarAnimatedStyle,
                { bottom: tabBarBottomOffset, backgroundColor: appShellBg },
              ]}
            >
              {TAB_ITEMS.map((tabItem) => {
                const selected = activeTab === tabItem.id;
                const iconName: keyof typeof Ionicons.glyphMap =
                  tabItem.id === 'inbox'
                    ? selected
                      ? 'mail'
                      : 'mail-outline'
                    : tabItem.icon;
                return (
                  <Pressable
                    key={tabItem.id}
                    style={({ pressed }) => [styles.tabItem, pressed && styles.tabItemPressed]}
                    onPress={() => setActiveTab(tabItem.id)}
                  >
                    <View style={[styles.tabIconWrap, selected && styles.tabIconWrapActive]}>
                      {tabItem.id === 'profile' ? (
                        <View style={[styles.tabProfileAvatar, selected && styles.tabProfileAvatarActive]}>
                          <Text style={[styles.tabProfileAvatarText, selected && styles.tabProfileAvatarTextActive]}>
                            {userInitials}
                          </Text>
                        </View>
                      ) : (
                        <>
                          <Ionicons
                            name={iconName}
                            size={20}
                            color={selected ? '#1D4ED8' : '#475569'}
                          />
                          {tabItem.id === 'inbox' && hasUnreadInboxNotifications ? (
                            <View style={styles.tabInboxUnreadBubbleOrange} />
                          ) : null}
                        </>
                      )}
                    </View>
                    <Text style={[styles.tabLabel, selected && styles.tabLabelActive]}>
                      {tabItem.label}
                    </Text>
                  </Pressable>
                );
              })}
            </Reanimated.View>
          )}

          {activeTab === 'dashboard' && showComposer && composerHomeMode && (
            <HomeComposeOverlay
              styles={styles}
              progress={homeComposeProgress}
              composeDraft={composeDraft}
              setComposeDraft={setComposeDraft}
              userInitials={userInitials}
              closeHomeComposer={closeHomeComposer}
              myCommunities={myCommunities}
              activeCommunityId={activeCommunityId}
              onSelectCommunity={selectCommunity}
              onPost={() => {
                if (!composeDraft.trim()) return;
                closeHomeComposer();
              }}
            />
          )}

          <AddPropertyFlow
            show={showAddPropertyFlow}
            addPropertyStep={addPropertyStep}
            setAddPropertyStep={setAddPropertyStep}
            editingPropertyId={editingPropertyId}
            draftUseCases={draftUseCases}
            setDraftUseCases={setDraftUseCases}
            propertyDraft={propertyDraft}
            setPropertyDraft={setPropertyDraft}
            closeAddPropertyFlow={closeAddPropertyFlow}
            savePropertyDraft={savePropertyDraft}
          />
          <CircleHubModal
            visible={showCircleHub}
            onClose={() => setShowCircleHub(false)}
            styles={styles}
            circleSearch={circleSearch}
            setCircleSearch={setCircleSearch}
            onMessageMember={(name) => {
              setShowCircleHub(false);
              setActiveTab('inbox');
              setInboxSubTab('chat');
              setInboxChatFilter('professionals');
              setInboxOpenChatRequest((prev) => ({
                name,
                nonce: (prev?.nonce ?? 0) + 1,
              }));
            }}
          />
          <CreateCommunityModal
            visible={showCreateCommunityModal}
            categories={COMMUNITY_CATEGORIES}
            step={createCommunityStep}
            setStep={setCreateCommunityStep}
            selectedCategory={newCommunityCategory}
            onSelectCategory={setNewCommunityCategory}
            visibility={newCommunityVisibility}
            onSelectVisibility={setNewCommunityVisibility}
            communityName={newCommunityName}
            onChangeCommunityName={setNewCommunityName}
            communityDescription={newCommunityDescription}
            onChangeCommunityDescription={setNewCommunityDescription}
            onClose={closeCreateCommunityModal}
            onCreate={createCommunity}
          />

          <CommunitiesDrawer
            mounted={drawerMounted}
            isOpen={friendsMenuOpen}
            drawerWidth={DRAWER_WIDTH}
            drawerTranslateX={drawerTranslateX}
            drawerBackdropOpacity={drawerBackdropOpacity}
            onClose={closeCommunitiesDrawer}
            myCommunities={myCommunities}
            discoverCommunities={discoverCommunities}
            activeCommunityId={activeCommunityId}
            onSelectCommunity={(id) => {
              selectCommunity(id);
              if (activeTab === 'dashboard' && homeFeedNavigationRef.isReady()) {
                homeFeedNavigationRef.navigate('CommunityFeed', { communityId: id });
              }
            }}
            onJoinDiscoveredCommunity={joinDiscoveredCommunity}
            onOpenExplore={() => {
              closeCommunitiesDrawer();
              if (activeTab === 'dashboard' && homeFeedNavigationRef.isReady()) {
                homeFeedNavigationRef.navigate('ExploreCommunities');
              }
            }}
            onOpenCreateCommunity={openCreateCommunityModal}
            homeLogo={HOME_ICON_LOGO}
          />
            </View>
          </View>
        )}
      </BottomSheetModalProvider>
    </GestureHandlerRootView>
  );
}

export default function App() {
  return (
    <SafeAreaProvider>
      <AppImpl />
    </SafeAreaProvider>
  );
}

const styles = StyleSheet.create({
  gestureRoot: { flex: 1 },
  authSafeArea: { flex: 1, backgroundColor: '#FFFFFF' },
  authScreenFlex: { flex: 1 },
  authLoadingOverlay: {
    position: 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    zIndex: 220,
    backgroundColor: 'rgba(255,255,255,0.92)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  authLoadingVideo: {
    width: 220,
    height: 220,
  },
  signInScrollContent: {
    flexGrow: 1,
    paddingBottom: 18,
  },
  signInRoot: {
    flex: 1,
    minHeight: 0,
  },
  signInBrandArea: {
    flex: 2,
    minHeight: 0,
    justifyContent: 'center',
    paddingHorizontal: 0,
    paddingTop: 6,
  },
  signupTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 18,
    paddingTop: 8,
    paddingBottom: 4,
  },
  signupTopRowCredentials: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 18,
    paddingTop: 8,
    paddingBottom: 4,
  },
  signupBackButton: {
    width: 34,
    height: 34,
    borderRadius: 17,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#FFFFFF',
  },
  signupTopLogoWrap: {
    width: 200,
    height: 40,
    overflow: 'hidden',
    alignItems: 'flex-start',
    justifyContent: 'center',
  },
  signupCloseButton: {
    width: 34,
    height: 34,
    borderRadius: 17,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#FFFFFF',
  },
  signupHeaderRightSpacer: {
    width: 34,
    height: 34,
  },
  signInFormArea: {
    flex: 5,
    minHeight: 0,
    paddingHorizontal: 0,
    paddingBottom: 8,
  },
  signInFormAreaInner: {
    flex: 1,
    minHeight: 0,
  },
  signInFormAnimated: {
    flex: 1,
    minHeight: 0,
  },
  authSignInFormCardFlex: {
    flex: 1,
    minHeight: 0,
    marginHorizontal: 16,
    marginTop: 4,
    marginBottom: 8,
    paddingVertical: 14,
    paddingHorizontal: 14,
    borderColor: '#BFDBFE',
    shadowColor: '#1D4ED8',
    shadowOpacity: 0.1,
    shadowRadius: 14,
    shadowOffset: { width: 0, height: 6 },
    elevation: 4,
  },
  signInCardInner: {
    flex: 1,
    minHeight: 0,
  },
  signInFormTop: {
    flexShrink: 0,
  },
  signInFlexibleGap: {
    flex: 1,
    minHeight: 0,
  },
  signupFooterSpacer: {
    height: 8,
  },
  signInFormFooter: {
    flexShrink: 0,
    paddingTop: 4,
  },
  signInSectionTitle: {
    color: '#0F172A',
    fontSize: 20,
    fontWeight: '800',
    letterSpacing: 0.2,
    marginBottom: 8,
  },
  signupElegantTitle: {
    color: '#0B1B39',
    fontSize: 34,
    lineHeight: 38,
    fontWeight: '700',
    letterSpacing: -0.4,
    fontFamily: 'serif',
    marginBottom: 12,
  },
  signInFieldGroup: {
    marginBottom: 8,
  },
  signInBottomRow: {
    flexDirection: 'row',
    justifyContent: 'center',
    marginTop: 10,
  },
  authSocialWrapSignIn: {
    marginTop: 8,
    marginBottom: 0,
  },
  authBrandLogoSignInFit: {
    width: 160,
    height: 160,
    marginBottom: 0,
  },
  landingScrollContent: {
    paddingTop: 20,
    paddingBottom: 28,
    backgroundColor: '#FFFFFF',
  },
  landingTopBrand: {
    alignItems: 'center',
    marginBottom: 16,
  },
  landingLogo: {
    width: 210,
    height: 150,
  },
  landingCardRow: {
    paddingLeft: 14,
    paddingRight: 10,
    gap: 10,
    flexDirection: 'row',
  },
  landingMarqueeContainer: {
    overflow: 'hidden',
    width: '100%',
    paddingBottom: 8,
  },
  landingMarqueeTrack: {
    flexDirection: 'row',
  },
  landingShowcaseCard: {
    width: 115,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    overflow: 'hidden',
    backgroundColor: '#FFFFFF',
  },
  landingShowcaseImage: {
    width: '100%',
    height: 106,
  },
  landingShowcaseMeta: {
    paddingHorizontal: 8,
    paddingVertical: 8,
  },
  landingShowcaseTitle: {
    color: '#0B1B39',
    fontSize: 16,
    fontWeight: '700',
  },
  landingShowcaseSubtitle: {
    color: '#334155',
    fontSize: 12,
    marginTop: 2,
  },
  landingHeroTitle: {
    marginTop: 10,
    textAlign: 'center',
    color: '#10203D',
    fontSize: 58,
    lineHeight: 64,
    fontWeight: '400',
    letterSpacing: -0.4,
    fontFamily: 'serif',
  },
  landingFeatureRow: {
    marginTop: 16,
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingHorizontal: 20,
  },
  landingFeatureItem: {
    alignItems: 'center',
    width: '24%',
    borderRightWidth: 1,
    borderColor: '#E2E8F0',
  },
  landingFeatureText: {
    marginTop: 6,
    color: '#1E293B',
    fontSize: 12,
    fontWeight: '500',
    textAlign: 'center',
  },
  landingSubcopy: {
    marginTop: 20,
    textAlign: 'center',
    color: '#0F172A',
    fontSize: 12,
    letterSpacing: 2,
    lineHeight: 19,
  },
  landingSubcopyAccent: {
    color: '#8B7A55',
    fontWeight: '700',
  },
  landingActions: {
    marginTop: 20,
    paddingHorizontal: 24,
    gap: 10,
    alignItems: 'center',
  },
  landingLegalText: {
    fontSize: 11,
    color: '#64748B',
    textAlign: 'left',
    lineHeight: 16,
    width: '100%',
    writingDirection: 'ltr',
  },
  landingLegalLink: {
    color: '#2563EB',
    fontWeight: '600',
  },
  landingCtaButton: {
    width: '86%',
    borderRadius: 14,
    backgroundColor: '#0F172A',
    paddingVertical: 14,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 2,
  },
  landingCtaButtonText: {
    color: '#FFFFFF',
    fontSize: 17,
    fontWeight: '700',
  },
  flowCtaButton: {
    width: '86%',
    alignSelf: 'center',
    borderRadius: 14,
    backgroundColor: '#0F172A',
    paddingVertical: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },
  flowCtaButtonDisabled: {
    opacity: 0.45,
  },
  flowCtaButtonText: {
    color: '#FFFFFF',
    fontSize: 17,
    fontWeight: '700',
  },
  signupLegalText: {
    color: '#6B7280',
    fontSize: 11,
    lineHeight: 16,
    marginTop: 10,
    textAlign: 'left',
  },
  signupAccessory: {
    height: 44,
    backgroundColor: '#F8F6F2',
    flexDirection: 'row',
    justifyContent: 'flex-end',
    alignItems: 'center',
    paddingHorizontal: 16,
    borderTopWidth: 1,
    borderTopColor: '#E6E0D4',
  },
  signupAccessoryDone: {
    color: '#1A1A2E',
    fontSize: 16,
    fontWeight: '600',
  },
  codeRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginTop: 8,
    marginBottom: 12,
  },
  codeBox: {
    width: 34,
    height: 44,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: '#D8CFBF',
    backgroundColor: '#FBF9F4',
    color: '#1E293B',
    fontSize: 18,
    fontWeight: '600',
  },
  codeBoxActive: {
    borderColor: '#9C8A68',
    backgroundColor: '#FFFDF8',
  },
  codeHintText: {
    color: '#5B6472',
    fontSize: 12,
    lineHeight: 18,
    marginBottom: 4,
  },
  codeResendText: {
    color: '#1D4ED8',
    fontWeight: '600',
  },
  usernameStatusText: {
    color: '#6B7280',
    fontSize: 12,
    marginTop: 4,
  },
  usernameAvailableRow: {
    marginTop: 6,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  usernameAvailableText: {
    color: '#15803D',
    fontSize: 12,
    fontWeight: '600',
  },
  onboardingRoot: {
    flex: 1,
    minHeight: 0,
  },
  onboardingHeaderBand: {
    flex: 1,
    minHeight: 0,
    justifyContent: 'center',
    paddingHorizontal: 20,
    paddingVertical: 6,
    backgroundColor: '#EEF4FF',
  },
  onboardingBrandStrip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    alignSelf: 'center',
    maxWidth: '100%',
  },
  onboardingBrandLogo: {
    width: 48,
    height: 48,
  },
  onboardingBrandTextCol: {
    flexShrink: 1,
    minWidth: 0,
  },
  onboardingBrandName: {
    color: '#0F172A',
    fontSize: 15,
    letterSpacing: 0.15,
    fontWeight: '800',
  },
  onboardingBrandTagline: {
    color: '#64748B',
    marginTop: 2,
    fontSize: 12,
    lineHeight: 16,
  },
  onboardingQuestionPanel: {
    flex: 9,
    minHeight: 0,
    backgroundColor: '#FFFFFF',
    borderTopLeftRadius: 22,
    borderTopRightRadius: 22,
    borderWidth: 1,
    borderBottomWidth: 0,
    borderColor: '#BFDBFE',
    shadowColor: '#1D4ED8',
    shadowOpacity: 0.12,
    shadowRadius: 16,
    shadowOffset: { width: 0, height: -4 },
    elevation: 4,
  },
  onboardingPanelInner: {
    flex: 1,
    minHeight: 0,
    paddingHorizontal: 20,
    paddingTop: 14,
    paddingBottom: 10,
  },
  onboardingTopBlock: {
    marginBottom: 6,
  },
  onboardingStepAnimWrap: {
    flex: 1,
    minHeight: 0,
  },
  onboardingStepMeta: {
    marginBottom: 6,
  },
  onboardingStepTitle: {
    color: '#0F172A',
    fontSize: 20,
    fontWeight: '800',
    lineHeight: 22,
    marginBottom: 6,
  },
  onboardingHint: {
    color: '#475569',
    fontSize: 12,
    lineHeight: 17,
  },
  onboardingStepBody: {
    flex: 1,
    minHeight: 0,
    paddingTop: 6,
    justifyContent: 'flex-start',
  },
  onboardingStepBodyOptions: {
    justifyContent: 'center',
  },
  onboardingFooter: {
    paddingTop: 8,
  },
  onboardingActionsRow: {
    flexDirection: 'row',
    gap: 8,
    alignSelf: 'stretch',
  },
  onboardingBottomRow: {
    flexDirection: 'row',
    justifyContent: 'center',
    marginTop: 10,
  },
  onboardingNavPrimary: {
    backgroundColor: '#1D4ED8',
    borderRadius: 11,
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 10,
    paddingHorizontal: 12,
    flex: 1,
    shadowColor: '#2563EB',
    shadowOpacity: 0.24,
    shadowRadius: 10,
    shadowOffset: { width: 0, height: 3 },
    elevation: 4,
  },
  onboardingNavPrimaryText: {
    color: '#FFFFFF',
    fontSize: 13,
    fontWeight: '700',
  },
  onboardingNavSecondary: {
    backgroundColor: '#EFF6FF',
    borderRadius: 11,
    borderWidth: 1,
    borderColor: '#93C5FD',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 10,
    paddingHorizontal: 12,
    flex: 1,
  },
  onboardingNavSecondaryText: {
    color: '#0F172A',
    fontSize: 13,
    fontWeight: '700',
  },
  reviewCardOnboarding: {
    backgroundColor: '#F8FBFF',
    borderWidth: 1,
    borderColor: '#BFDBFE',
    borderRadius: 12,
    padding: 10,
    marginTop: 4,
  },
  reviewRowOnboarding: {
    color: '#475569',
    fontSize: 12,
    lineHeight: 18,
    marginBottom: 4,
  },
  authBrandCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 22,
    paddingVertical: 18,
    paddingHorizontal: 16,
    borderWidth: 1,
    borderColor: '#BFDBFE',
    alignItems: 'center',
    shadowColor: '#1D4ED8',
    shadowOpacity: 0.12,
    shadowRadius: 18,
    shadowOffset: { width: 0, height: 10 },
    elevation: 5,
  },
  authBrandCardSignIn: {
    alignSelf: 'stretch',
    borderTopLeftRadius: 0,
    borderTopRightRadius: 0,
    borderBottomLeftRadius: 22,
    borderBottomRightRadius: 22,
    borderTopWidth: 0,
    borderLeftWidth: 0,
    borderRightWidth: 0,
    borderBottomWidth: 1,
    marginBottom: 0,
    paddingVertical: 12,
    paddingHorizontal: 16,
    shadowOpacity: 0.05,
    shadowRadius: 14,
    shadowOffset: { width: 0, height: 6 },
    elevation: 2,
  },
  authBrandLogo: { width: 100, height: 100, marginBottom: 10 },
  authBrandName: {
    color: '#0F172A',
    fontSize: 18,
    letterSpacing: 0.2,
    fontWeight: '800',
  },
  authBrandTagline: {
    color: '#475569',
    marginTop: 1,
    fontSize: 14,
    textAlign: 'center',
    lineHeight: 20,
    paddingHorizontal: 6,
  },
  authOrRowCompact: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 6,
    gap: 8,
  },
  authOrLine: {
    flex: 1,
    height: StyleSheet.hairlineWidth,
    backgroundColor: '#E2E8F0',
  },
  authOrTextCompact: {
    color: '#94A3B8',
    fontSize: 11,
    fontWeight: '600',
    letterSpacing: 0.2,
  },
  authSocialRow: {
    flexDirection: 'row',
    gap: 8,
    alignSelf: 'stretch',
  },
  authSocialChip: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 8,
    paddingHorizontal: 10,
    borderRadius: 10,
    backgroundColor: '#EFF6FF',
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: '#BFDBFE',
  },
  authSocialChipPressed: {
    opacity: 0.88,
    backgroundColor: '#DBEAFE',
  },
  authSocialChipText: {
    fontSize: 12,
    fontWeight: '600',
    color: '#475569',
  },
  authCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 22,
    padding: 18,
    borderWidth: 1,
    borderColor: '#BFDBFE',
    shadowColor: '#1D4ED8',
    shadowOpacity: 0.1,
    shadowRadius: 16,
    shadowOffset: { width: 0, height: 10 },
    elevation: 4,
  },
  authCardHint: {
    color: '#64748B',
    fontSize: 13,
    lineHeight: 19,
    marginTop: -4,
    marginBottom: 12,
  },
  fieldGroup: { marginBottom: 12 },
  label: { color: '#1E293B', marginBottom: 6, fontSize: 13, fontWeight: '700' },
  input: {
    backgroundColor: '#F8FBFF',
    borderWidth: 1,
    borderColor: '#93C5FD',
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 12,
    fontSize: 15,
    color: '#0F172A',
  },
  primaryButton: {
    backgroundColor: '#2563EB',
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 14,
    flex: 1,
  },
  primaryButtonText: { color: '#FFFFFF', fontSize: 15, fontWeight: '700' },
  authPrimaryButton: {
    backgroundColor: '#1D4ED8',
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 14,
    flex: 1,
    shadowColor: '#2563EB',
    shadowOpacity: 0.28,
    shadowRadius: 10,
    shadowOffset: { width: 0, height: 3 },
    elevation: 4,
  },
  authPrimaryButtonText: { color: '#FFFFFF', fontSize: 15, fontWeight: '800' },
  secondaryButton: {
    backgroundColor: '#E2E8F0',
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 14,
    flex: 1,
  },
  buttonPressed: { transform: [{ scale: 0.98 }], opacity: 0.95 },
  secondaryButtonDisabled: { opacity: 0.5 },
  secondaryButtonText: { color: '#334155', fontSize: 15, fontWeight: '700' },
  authSecondaryButton: {
    backgroundColor: '#EFF6FF',
    borderRadius: 14,
    borderWidth: 1,
    borderColor: '#93C5FD',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 14,
    flex: 1,
  },
  authSecondaryButtonText: { color: '#0F172A', fontSize: 15, fontWeight: '800' },
  fullWidthButton: {
    width: '100%',
    alignSelf: 'stretch',
  },
  bottomRow: { flexDirection: 'row', justifyContent: 'center', marginTop: 14 },
  bottomText: { color: '#64748B', fontSize: 13 },
  linkText: { color: '#1D4ED8', fontSize: 13, fontWeight: '700' },
  errorText: { color: '#B91C1C', fontSize: 12, fontWeight: '600', marginBottom: 8 },
  onboardingHintText: { color: '#1E40AF', fontSize: 12, fontWeight: '600', marginTop: 10 },
  stepText: {
    color: '#475569',
    fontSize: 12,
    fontWeight: '700',
    marginBottom: 8,
    textTransform: 'uppercase',
    letterSpacing: 0.8,
  },
  progressTrack: {
    width: '100%',
    backgroundColor: '#DBEAFE',
    borderRadius: 999,
    height: 8,
    marginBottom: 14,
    overflow: 'hidden',
  },
  progressBar: { height: '100%', backgroundColor: '#1D4ED8', borderRadius: 999 },
  sectionTitle: { color: '#0F172A', fontSize: 18, fontWeight: '800', marginBottom: 10 },
  optionList: { gap: 8 },
  optionButton: {
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#BFDBFE',
    borderRadius: 12,
    paddingVertical: 12,
    paddingHorizontal: 14,
  },
  optionButtonSelected: { backgroundColor: '#DBEAFE', borderColor: '#3B82F6' },
  optionText: { color: '#334155', fontSize: 14, fontWeight: '600' },
  optionTextSelected: { color: '#1E40AF' },
  ...profileStyles,
  appContainer: { flex: 1, backgroundColor: '#EEF2FF' },
  appContent: { padding: 14, paddingTop: 18, paddingBottom: 22, gap: 12 },
  appContentHome: {
    paddingHorizontal: 14,
    paddingTop: 4,
    paddingBottom: 22,
    gap: 12,
  },
  /** Home tab stack: no horizontal padding here — the feed applies its own so pushed screens are edge-to-edge. */
  appDashboardMain: {
    paddingHorizontal: 0,
    paddingTop: 4,
    paddingBottom: 0,
    gap: 0,
  },
  appContentFill: { flex: 1, minHeight: 0 },
  card: { backgroundColor: '#F8FAFC', borderRadius: 16, padding: 14 },
  cardTitle: { color: '#0F172A', fontSize: 16, fontWeight: '800' },
  rowBetween: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  mutedText: { color: '#64748B', fontSize: 13, marginTop: 2 },
  badge: {
    backgroundColor: '#DBEAFE',
    color: '#1E40AF',
    fontSize: 12,
    fontWeight: '700',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 999,
  },
  kpiGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    marginTop: 12,
  },
  kpiCard: {
    width: '48%',
    maxWidth: '48%',
    backgroundColor: '#FFFFFF',
    borderRadius: 12,
    padding: 10,
    marginBottom: 10,
  },
  mapMock: {
    height: 150,
    borderRadius: 14,
    backgroundColor: '#E2E8F0',
    position: 'relative',
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: '#CBD5E1',
  },
  mapDot: { width: 14, height: 14, borderRadius: 7, position: 'absolute' },
  dotUrgent: { backgroundColor: '#DC2626' },
  dotActive: { backgroundColor: '#F59E0B' },
  dotScheduled: { backgroundColor: '#2563EB' },
  legendRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginTop: 10,
  },
  legendItem: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  legendSwatch: { width: 10, height: 10, borderRadius: 5 },
  legendText: { color: '#475569', fontSize: 12, fontWeight: '600' },
  analyticsCard: {
    width: 155,
    marginRight: 10,
    backgroundColor: '#FFFFFF',
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    padding: 12,
  },
  analyticsLabel: { color: '#64748B', fontSize: 12 },
  analyticsValue: { color: '#0F172A', fontSize: 22, fontWeight: '800', marginTop: 6 },
  listItem: {
    backgroundColor: '#FFFFFF',
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    padding: 10,
    marginTop: 10,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 8,
  },
  itemTitle: { color: '#0F172A', fontWeight: '800', fontSize: 13, letterSpacing: 0.1 },
  itemSubtext: { color: '#64748B', fontSize: 12, marginTop: 2 },
  metricRow: {
    marginTop: 8,
    paddingVertical: 8,
    borderBottomWidth: 1,
    borderBottomColor: '#E2E8F0',
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 8,
  },
  metricValue: { color: '#0F172A', fontSize: 12, fontWeight: '700' },
  settingsRow: {
    marginTop: 10,
    paddingTop: 10,
    borderTopWidth: 1,
    borderTopColor: '#E2E8F0',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  settingsRowFirst: {
    marginTop: 0,
    paddingTop: 0,
    borderTopWidth: 0,
  },
  sectionDivider: {
    height: 1,
    backgroundColor: '#E2E8F0',
    marginVertical: 12,
  },
  warningRow: {
    marginTop: 8,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#E2E8F0',
    borderRadius: 12,
    padding: 10,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 8,
  },
  alertChip: {
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 999,
    fontSize: 11,
    fontWeight: '700',
  },
  alertChipHigh: { backgroundColor: '#FEE2E2', color: '#B91C1C' },
  alertChipMedium: { backgroundColor: '#FEF3C7', color: '#92400E' },
  triageBox: {
    backgroundColor: '#FFFFFF',
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    padding: 10,
  },
  chipRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginTop: 8 },
  routeChip: {
    backgroundColor: '#DBEAFE',
    color: '#1E40AF',
    fontSize: 11,
    fontWeight: '700',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 999,
  },
  quoteRow: {
    backgroundColor: '#FFFFFF',
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    padding: 10,
    marginTop: 8,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  quoteRight: { alignItems: 'flex-end' },
  quotePrice: { color: '#0F172A', fontSize: 16, fontWeight: '800' },
  quoteRecommended: { color: '#047857' },
  statusShareRow: {
    marginTop: 8,
    backgroundColor: '#EFF6FF',
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#BFDBFE',
    padding: 10,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 10,
  },
  bulkCard: {
    marginTop: 8,
    backgroundColor: '#FFFFFF',
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    padding: 10,
  },
  bulkButtonRow: { gap: 8, marginTop: 10 },
  badgeSoft: {
    color: '#1E40AF',
    backgroundColor: '#DBEAFE',
    fontSize: 11,
    fontWeight: '700',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 999,
  },
  tabBar: {
    position: 'absolute',
    left: 8,
    right: 8,
    flexDirection: 'row',
    justifyContent: 'space-around',
    alignItems: 'center',
    borderRadius: 18,
    paddingHorizontal: 6,
    paddingTop: 6,
    paddingBottom: 7,
    /** No top border / upward shadow — both read as a strip above the bar on iOS. */
    borderTopWidth: 0,
    /** Base fill; JSX overrides with `appShellBg` for inbox/dark. */
    backgroundColor: '#EEF2FF',
    shadowOpacity: 0,
    shadowRadius: 0,
    shadowOffset: { width: 0, height: 0 },
    elevation: 0,
  },
  tabItem: { flex: 1, alignItems: 'center', gap: 4, minWidth: 0 },
  tabItemPressed: { opacity: 0.8 },
  tabIconWrap: {
    minWidth: 34,
    height: 28,
    alignItems: 'center',
    justifyContent: 'center',
    transform: [{ translateY: -2 }],
  },
  tabIconWrapActive: {
    backgroundColor: '#E0EBFF',
    borderRadius: 999,
    paddingHorizontal: 9,
  },
  tabInboxUnreadBubbleOrange: {
    position: 'absolute',
    top: 1,
    right: -1,
    width: 9,
    height: 9,
    borderRadius: 4.5,
    backgroundColor: '#F97316',
    borderWidth: 1,
    borderColor: '#FFFFFF',
  },
  tabProfileAvatar: {
    width: 22,
    height: 22,
    borderRadius: 11,
    backgroundColor: '#E2E8F0',
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: '#CBD5E1',
  },
  tabProfileAvatarActive: {
    backgroundColor: '#2563EB',
    borderColor: '#2563EB',
  },
  tabProfileAvatarText: {
    color: '#475569',
    fontSize: 9,
    fontWeight: '700',
  },
  tabProfileAvatarTextActive: {
    color: '#FFFFFF',
  },
  tabLabel: { color: '#64748B', fontSize: 10, fontWeight: '600', textAlign: 'center' },
  tabLabelActive: { color: '#1D4ED8' },
  ...operationsStyles,
  menuButton: {
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: '#E2E8F0',
    alignItems: 'center',
    justifyContent: 'center',
  },
  appTopStrip: {
    marginHorizontal: 0,
    marginTop: 0,
    paddingHorizontal: 14,
    paddingVertical: 4,
  },
  homeTopStripOverlay: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    zIndex: 8,
    backgroundColor: 'transparent',
  },
  appTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    minHeight: 34,
  },
  homeTopRow: {
    justifyContent: 'space-between',
  },
  homeTopFriendsBtn: {},
  appTopIconBtn: {
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: '#F1F5F9',
    alignItems: 'center',
    justifyContent: 'center',
  },
  appTopIconSpacer: {
    width: 34,
    height: 34,
  },
  homeSearchGlow: {
    flex: 1,
    maxWidth: 430,
    borderRadius: 999,
    padding: 2,
    /** No drop shadow — on iOS it reads as a second layer / “cutoff” on #EEF2FF. */
    shadowOpacity: 0,
    shadowRadius: 0,
    shadowOffset: { width: 0, height: 0 },
    elevation: 0,
  },
  homeSearchInner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: '#0B1220',
    borderRadius: 999,
    paddingHorizontal: 8,
    minHeight: 34,
  },
  homeSearchLogoFrame: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: '#3B82F6',
    alignItems: 'center',
    justifyContent: 'center',
    shadowOpacity: 0,
    shadowRadius: 0,
    shadowOffset: { width: 0, height: 0 },
    elevation: 0,
  },
  homeSearchLogoWrap: {
    width: 31,
    height: 31,
    borderRadius: 16,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: '#FFFFFF',
    backgroundColor: '#FFFFFF',
  },
  homeSearchLogo: {
    width: '100%',
    height: '100%',
  },
  appTopSearchWrap: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: '#F8FAFC',
    borderRadius: 999,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: '#E2E8F0',
    paddingHorizontal: 10,
    paddingVertical: 2,
    minHeight: 34,
  },
  appTopSearchInput: {
    flex: 1,
    paddingVertical: 5,
    color: '#E2E8F0',
    fontSize: 12,
  },
  appTopTitleSlot: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  appTopTitle: {
    color: '#475569',
    fontSize: 15,
    fontWeight: '600',
    letterSpacing: 0.25,
  },
  ...inboxStyles,
  ...feedStyles,
  circleOverlay: {
    flex: 1,
    backgroundColor: 'rgba(2,6,23,0.42)',
    justifyContent: 'flex-end',
  },
  circleSheet: {
    maxHeight: '93%',
    backgroundColor: '#F8FAFC',
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    borderTopWidth: 1,
    borderColor: '#E2E8F0',
    overflow: 'hidden',
  },
  circleHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 14,
    paddingVertical: 12,
    backgroundColor: '#FFFFFF',
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: '#E2E8F0',
    gap: 8,
  },
  circleTitle: { color: '#0F172A', fontSize: 16, fontWeight: '800', flex: 1 },
  circleBody: { padding: 14, gap: 10, paddingBottom: 24 },
  circleRewardCard: {
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#DBEAFE',
    borderRadius: 12,
    padding: 12,
  },
  circleRewardText: { color: '#1E3A8A', fontSize: 12, fontWeight: '700' },
  circleProgressTrack: { height: 8, borderRadius: 999, backgroundColor: '#E2E8F0', marginTop: 8 },
  circleProgressFill: { width: '67%', height: '100%', borderRadius: 999, backgroundColor: '#3B82F6' },
  circleRewardSub: { color: '#64748B', fontSize: 11, marginTop: 8, lineHeight: 15 },
  circleSearchWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#E2E8F0',
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 9,
  },
  circleSearchInput: { flex: 1, color: '#0F172A', fontSize: 13, paddingVertical: 0 },
  circleSectionTitle: { color: '#0F172A', fontSize: 15, fontWeight: '800', marginTop: 2 },
  circleSuggestionsRow: { flexDirection: 'row', gap: 10, paddingVertical: 2 },
  circlePersonCard: {
    width: 188,
    backgroundColor: '#FFFFFF',
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#DBEAFE',
    padding: 10,
    shadowColor: '#2563EB',
    shadowOpacity: 0.08,
    shadowRadius: 10,
    shadowOffset: { width: 0, height: 3 },
    elevation: 2,
  },
  circleAvatar: {
    width: 42,
    height: 42,
    borderRadius: 21,
    backgroundColor: '#DBEAFE',
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1.5,
    borderColor: '#60A5FA',
    shadowColor: '#2563EB',
    shadowOpacity: 0.28,
    shadowRadius: 9,
    shadowOffset: { width: 0, height: 2 },
    elevation: 5,
  },
  circleAvatarText: { color: '#1E40AF', fontSize: 12, fontWeight: '800' },
  circlePersonName: { color: '#0F172A', fontSize: 13, fontWeight: '800', marginTop: 8, letterSpacing: 0.1 },
  circlePersonRole: { color: '#475569', fontSize: 11, marginTop: 2 },
  circlePersonHint: { color: '#64748B', fontSize: 10, marginTop: 5, minHeight: 28 },
  circleConnectBtn: {
    marginTop: 8,
    backgroundColor: '#2563EB',
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 8,
  },
  circleConnectBtnText: { color: '#FFFFFF', fontSize: 11, fontWeight: '700' },
  circleInviteCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    padding: 12,
  },
  circleQrMock: {
    marginTop: 10,
    height: 106,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#CBD5E1',
    backgroundColor: '#F8FAFC',
    alignItems: 'center',
    justifyContent: 'center',
  },
  circleShareRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 10 },
  circleShareChip: {
    backgroundColor: '#EFF6FF',
    borderColor: '#BFDBFE',
    borderWidth: 1,
    borderRadius: 999,
    paddingHorizontal: 10,
    paddingVertical: 6,
  },
  circleShareChipText: { color: '#1E40AF', fontSize: 11, fontWeight: '700' },
  circleConnectionRow: {
    backgroundColor: '#FFFFFF',
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#DBEAFE',
    padding: 10,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 8,
    shadowColor: '#2563EB',
    shadowOpacity: 0.06,
    shadowRadius: 8,
    shadowOffset: { width: 0, height: 2 },
    elevation: 1,
  },
  circleMessageBtn: {
    backgroundColor: '#E2E8F0',
    borderRadius: 10,
    paddingHorizontal: 10,
    paddingVertical: 7,
  },
  circleMessageBtnText: { color: '#334155', fontSize: 11, fontWeight: '700' },
  memberProfileModalRoot: { flex: 1 },
  memberProfileBackdrop: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: '#0F172A',
  },
  memberProfileScreen: { flex: 1, backgroundColor: '#EEF2FF' },
  memberProfileHeader: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    zIndex: 8,
    paddingHorizontal: 14,
    paddingTop: Platform.OS === 'ios' ? 52 : 12,
    paddingBottom: 6,
    backgroundColor: 'transparent',
    borderBottomWidth: 0,
  },
  memberBackIconBtn: {
    width: 34,
    height: 34,
    borderRadius: 17,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(15,23,42,0.32)',
  },
  memberProfileBody: { paddingHorizontal: 14, paddingTop: 0, gap: 10, paddingBottom: 24 },
  memberHeroWrap: {
    backgroundColor: '#FFFFFF',
    borderRadius: 14,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    overflow: 'hidden',
  },
  memberHeroBanner: { width: '100%', height: 150, backgroundColor: '#CBD5E1' },
  memberHeroOverlay: { paddingHorizontal: 14, paddingBottom: 12, marginTop: -34 },
  memberProfileHero: {
    backgroundColor: '#FFFFFF',
    borderRadius: 14,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    padding: 14,
    alignItems: 'center',
  },
  memberProfileAvatar: {
    width: 74,
    height: 74,
    borderRadius: 37,
    backgroundColor: '#DBEAFE',
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 2.5,
    borderColor: '#60A5FA',
    shadowColor: '#2563EB',
    shadowOpacity: 0.34,
    shadowRadius: 14,
    shadowOffset: { width: 0, height: 4 },
    elevation: 7,
  },
  memberProfileAvatarText: { color: '#1E40AF', fontWeight: '800', fontSize: 24 },
  memberHeroNameRow: { flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 10, flexWrap: 'wrap' },
  memberProfileName: { color: '#0F172A', fontSize: 20, fontWeight: '800', marginTop: 10, letterSpacing: 0.1 },
  memberProfileMeta: { color: '#64748B', fontSize: 13, marginTop: 5, textAlign: 'left' },
  memberVerifiedBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: '#EFF6FF',
    borderWidth: 1,
    borderColor: '#BFDBFE',
    borderRadius: 999,
    paddingHorizontal: 8,
    paddingVertical: 4,
  },
  memberVerifiedText: { color: '#1E40AF', fontSize: 10, fontWeight: '700' },
  memberVerifiedChip: {
    backgroundColor: 'rgba(255,255,255,0.18)',
    borderColor: 'rgba(255,255,255,0.38)',
  },
  memberSoftHeadline: { marginTop: 6, fontSize: 12, lineHeight: 16 },
  memberHandleFollowers: { marginTop: 3, color: '#CBD5E1', fontSize: 10, lineHeight: 14 },
  memberNameRowInline: { flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 8 },
  memberHeroAddFriendBtn: {
    marginTop: 10,
    alignSelf: 'flex-start',
    backgroundColor: 'rgba(255,255,255,0.2)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.42)',
    borderRadius: 999,
    paddingHorizontal: 12,
    paddingVertical: 6,
  },
  memberHeroAddFriendBtnConnected: {
    backgroundColor: 'rgba(16,185,129,0.28)',
    borderColor: 'rgba(167,243,208,0.68)',
  },
  memberHeroAddFriendBtnText: {
    color: '#FFFFFF',
    fontSize: 11,
    fontWeight: '700',
    letterSpacing: 0.1,
  },
  memberHeroBio: {
    marginTop: 14,
    color: '#E2E8F0',
    fontSize: 12,
    lineHeight: 16,
    maxWidth: '96%',
  },
  memberPostOverlayCard: {
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#E2E8F0',
    shadowColor: '#0F172A',
    shadowOpacity: 0.05,
    shadowRadius: 10,
    shadowOffset: { width: 0, height: 4 },
    elevation: 2,
  },
  memberActivityCard: {
    marginTop: 8,
    backgroundColor: '#F8FAFC',
    borderWidth: 1,
    borderColor: '#E2E8F0',
    borderRadius: 10,
    padding: 8,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  memberActivityThumb: { width: 54, height: 54, borderRadius: 8, backgroundColor: '#E2E8F0' },
  memberActivityMeta: { color: '#94A3B8', fontSize: 10, marginTop: 4 },
  memberSeeAllBtn: {
    marginTop: 10,
    backgroundColor: '#EFF6FF',
    borderWidth: 1,
    borderColor: '#BFDBFE',
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 8,
  },
  memberSeeAllText: { color: '#1E40AF', fontSize: 12, fontWeight: '700' },
  memberProfileActions: { gap: 8, marginTop: 4 },
});

