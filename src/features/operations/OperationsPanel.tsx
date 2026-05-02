import { Ionicons } from '@expo/vector-icons';
import { Ellipsis, Send, SquarePen, Trash2 } from 'lucide-react-native';
import * as Haptics from 'expo-haptics';
import DateTimePicker from '@react-native-community/datetimepicker';
import * as ImagePicker from 'expo-image-picker';
import { LinearGradient } from 'expo-linear-gradient';
import { useCallback, useEffect, useMemo, useRef, useState, type ComponentProps } from 'react';
import {
  Alert,
  Animated,
  Dimensions,
  Easing,
  Image,
  ImageBackground,
  KeyboardAvoidingView,
  Modal,
  PanResponder,
  Platform,
  Pressable,
  RefreshControl,
  Share,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  TextInput,
  Linking,
  View,
} from 'react-native';
import { Calendar, type DateData } from 'react-native-calendars';
import {
  NavigationContainer,
  NavigationIndependentTree,
  useNavigationContainerRef,
} from '@react-navigation/native';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import type { OperationsProperty, OperationsSubTab, PropertyUseCaseId } from './types';
import {
  getOrFetchPropertyData,
  normalizeAddressForCacheKey,
  type ZillowPropertyData,
} from '../../services/realEstateApiService';

type RequestStage = 'sent' | 'proposals' | 'scheduled' | 'inProgress' | 'done';
type RequestItemStatus = 'pending' | 'assigned' | 'onSite' | 'inProgress' | 'completed';

/** Maps live request status to the request-detail sub-view. Driven by backend, not the user. */
const STAGE_FROM_STATUS: Record<RequestItemStatus, RequestStage> = {
  pending: 'sent',
  assigned: 'proposals',
  onSite: 'inProgress',
  inProgress: 'inProgress',
  completed: 'done',
};

type OperationsPanelProps = {
  styles: Record<string, any>;
  operationsSubTab: OperationsSubTab;
  setOperationsSubTab: (tab: OperationsSubTab) => void;
  requestCreateTrigger: number;
  operationsProperties: OperationsProperty[];
  operationsPropertySearch: string;
  setOperationsPropertySearch: (value: string) => void;
  filteredOperationsProperties: OperationsProperty[];
  selectedProperty: OperationsProperty | null;
  setSelectedPropertyId: (id: string | null) => void;
  openCreatePropertyFlow: () => void;
  openEditPropertyFlow: (property: OperationsProperty) => void;
  persistPropertyDetailEdits: (params: {
    propertyId: string;
    address?: string;
    propertyType?: string;
    beds?: string;
    baths?: string;
    sqft?: string;
    yearBuilt?: string;
    imageUri?: string;
  }) => Promise<boolean>;
  deleteOperationsProperties: (ids: string[]) => void;
  propertyUseCaseLabel: Record<string, string>;
  renderOperationsTopStrip: (params: {
    operationsSearch: string;
    setOperationsSearch: (value: string) => void;
    filterLabel: string;
    onPressFilter: () => void;
    isSelectionMode: boolean;
    selectedCount: number;
    onCancelSelection: () => void;
    onDeleteSelection: () => void;
  }) => React.ReactNode;
};

type DetailStackParamList = {
  root: undefined;
  detail: undefined;
};

const DetailStack = createNativeStackNavigator<DetailStackParamList>();

export function OperationsPanel({
  styles,
  operationsSubTab,
  setOperationsSubTab,
  requestCreateTrigger,
  operationsProperties,
  operationsPropertySearch,
  setOperationsPropertySearch,
  filteredOperationsProperties,
  selectedProperty,
  setSelectedPropertyId,
  openCreatePropertyFlow,
  openEditPropertyFlow,
  persistPropertyDetailEdits,
  deleteOperationsProperties,
  propertyUseCaseLabel,
  renderOperationsTopStrip,
}: OperationsPanelProps) {
  const propertyNavRef = useNavigationContainerRef<DetailStackParamList>();
  const requestNavRef = useNavigationContainerRef<DetailStackParamList>();
  const insets = useSafeAreaInsets();
  type RequestItem = {
    id: string;
    address: string;
    title: string;
    category: string;
    status: RequestItemStatus;
    vendor: string | null;
    createdAt: string;
    updatedAgo: string;
    thumbnail: string;
  };
  const tabTransition = useRef(new Animated.Value(1)).current;
  const [requestsSearch, setRequestsSearch] = useState('');
  const [requestsFilter, setRequestsFilter] = useState<
    'all' | 'pending' | 'inProgress' | 'completed' | 'urgent'
  >(
    'all',
  );
  const [selectedRequestId, setSelectedRequestId] = useState<string | null>(null);
  const [showCreateRequestFlow, setShowCreateRequestFlow] = useState(false);
  const [createRequestStep, setCreateRequestStep] = useState(1);
  const [requestPropertyId, setRequestPropertyId] = useState<string | null>(null);
  const [requestQuickAction, setRequestQuickAction] = useState('');
  const [requestTitleDraft, setRequestTitleDraft] = useState('');
  const [requestDueBy, setRequestDueBy] = useState('ASAP');
  const [requestNotes, setRequestNotes] = useState('');
  const [showPropertyRequestQuestionnaire, setShowPropertyRequestQuestionnaire] = useState(false);
  const [questionnairePropertyId, setQuestionnairePropertyId] = useState<string | null>(null);
  const [propertyRequestStep, setPropertyRequestStep] = useState(1); // 1 scope, 2 availability, 3 time prefs, 4 estimate, 5 access, 6 summary
  const [propertyRequestJobType, setPropertyRequestJobType] = useState('');
  const [propertyRequestJobTypeIsCustom, setPropertyRequestJobTypeIsCustom] = useState(false);
  const [propertyRequestScope, setPropertyRequestScope] = useState('');
  const [availabilityStart, setAvailabilityStart] = useState<string | null>(null);
  const [availabilityEnd, setAvailabilityEnd] = useState<string | null>(null);
  const [preferredTimeSlots, setPreferredTimeSlots] = useState<string[]>(['flexible']);
  const [customTimeStart, setCustomTimeStart] = useState('09:00');
  const [customTimeEnd, setCustomTimeEnd] = useState('17:00');
  const [timePickerVisible, setTimePickerVisible] = useState(false);
  const [activeTimeField, setActiveTimeField] = useState<
    'start' | 'end' | 'estimateStart' | 'estimateEnd'
  >('start');
  const [timePickerDraft, setTimePickerDraft] = useState<Date>(new Date());
  const [allowOnSiteVisit, setAllowOnSiteVisit] = useState(false);
  const [estimateVisitStart, setEstimateVisitStart] = useState<string | null>(null);
  const [estimateVisitEnd, setEstimateVisitEnd] = useState<string | null>(null);
  const [estimateVisitTimeStart, setEstimateVisitTimeStart] = useState('09:00');
  const [estimateVisitTimeEnd, setEstimateVisitTimeEnd] = useState('17:00');
  const [estimateCalendarAnchor, setEstimateCalendarAnchor] = useState<string | null>(null);
  const [propertyOccupancy, setPropertyOccupancy] = useState<
    'furnishedNonOccupied' | 'furnishedOccupied' | 'fullyEmpty'
  >('furnishedOccupied');
  const [allowEstimateWithoutPresence, setAllowEstimateWithoutPresence] = useState(false);
  const [accessInstructions, setAccessInstructions] = useState('');
  const [propertyRequestPhotosCount, setPropertyRequestPhotosCount] = useState(0);
  const [requiresOnSiteVisitStep, setRequiresOnSiteVisitStep] = useState(false);
  const [availabilityCalendarAnchor, setAvailabilityCalendarAnchor] = useState<string | null>(null);
  const [isPropertySelectionMode, setIsPropertySelectionMode] = useState(false);
  const [selectedPropertyIds, setSelectedPropertyIds] = useState<string[]>([]);
  const [propertyCategoryFilter, setPropertyCategoryFilter] = useState<'all' | PropertyUseCaseId>('all');
  const [zillowSnapshots, setZillowSnapshots] = useState<Record<string, ZillowPropertyData>>({});
  const [propertyBannerUriById, setPropertyBannerUriById] = useState<Record<string, string>>({});
  const [propertyAddressOverrideById, setPropertyAddressOverrideById] = useState<Record<string, string>>({});
  const [propertySpecsOverrideById, setPropertySpecsOverrideById] = useState<
    Record<string, { beds: string; baths: string; sqft: string; yearBuilt: string; propertyType: string }>
  >({});
  const [isInlinePropertyEditMode, setIsInlinePropertyEditMode] = useState(false);
  const [isPersistingInlineEdits, setIsPersistingInlineEdits] = useState(false);
  const [isPersistingImageEdit, setIsPersistingImageEdit] = useState(false);
  const [propertyAddressDraft, setPropertyAddressDraft] = useState('');
  const [propertySpecsDraft, setPropertySpecsDraft] = useState({
    beds: '',
    baths: '',
    sqft: '',
    yearBuilt: '',
    propertyType: '',
  });
  const [isPropertiesRefreshing, setIsPropertiesRefreshing] = useState(false);
  const [isRequestsRefreshing, setIsRequestsRefreshing] = useState(false);
  const [propertyActionsPropertyId, setPropertyActionsPropertyId] = useState<string | null>(null);
  const skipNextPropertyCardPressRef = useRef(false);
  const propertyActionsTranslateY = useRef(new Animated.Value(420)).current;
  const propertyActionsBackdropOpacity = propertyActionsTranslateY.interpolate({
    inputRange: [0, 420],
    outputRange: [1, 0],
    extrapolate: 'clamp',
  });

  const calendarTheme = useMemo(
    () => ({
      backgroundColor: '#FFFFFF',
      calendarBackground: '#FFFFFF',
      textSectionTitleColor: '#64748B',
      dayTextColor: '#0F172A',
      todayTextColor: '#007AFF',
      monthTextColor: '#0F172A',
      arrowColor: '#007AFF',
      selectedDayBackgroundColor: '#007AFF',
      selectedDayTextColor: '#FFFFFF',
      textDayFontWeight: '600' as const,
      textMonthFontWeight: '700' as const,
      textDayHeaderFontWeight: '600' as const,
    }),
    [],
  );
  const livePulse = useRef(new Animated.Value(1)).current;
  const propertyImageById = useMemo(() => {
    const map: Record<string, string> = {};
    operationsProperties.forEach((property) => {
      const uri = String(property.imageUrl ?? '').trim();
      if (uri) map[property.id] = uri;
    });
    return map;
  }, [operationsProperties]);
  const isDisplayableImageUri = (value?: string | null) => {
    const v = String(value ?? '').trim();
    return /^(https?:\/\/|file:\/\/|content:\/\/|ph:\/\/|assets-library:\/\/)/i.test(v);
  };
  const isHttpImageUrl = isDisplayableImageUri;
  const resolvePropertyImageUrl = (propertyId?: string | null, explicit?: string | null) => {
    const direct = String(explicit ?? '').trim();
    if (isDisplayableImageUri(direct)) return direct;
    if (!propertyId) return '';
    const fromProperty = String(propertyImageById[propertyId] ?? '').trim();
    if (isDisplayableImageUri(fromProperty)) return fromProperty;
    return '';
  };
  const resolvePropertyBannerUri = (propertyId: string) => {
    const override = String(propertyBannerUriById[propertyId] ?? '').trim();
    if (isDisplayableImageUri(override)) return override;
    return resolvePropertyImageUrl(propertyId);
  };
  const handleAddPropertyStripPhotos = useCallback(async () => {
    if (!selectedProperty) return;
    if (isPersistingImageEdit) return;
    try {
      const permission = await ImagePicker.requestMediaLibraryPermissionsAsync();
      if (permission.status !== 'granted') {
        if (permission.status === 'denied' || permission.canAskAgain === false) {
          Alert.alert('Photo Access Required', 'Please enable photo library access in Settings to choose photos.', [
            { text: 'Cancel', style: 'cancel' },
            { text: 'Open Settings', onPress: () => void Linking.openSettings() },
          ]);
        }
        return;
      }

      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ['images'],
        quality: 1,
        allowsMultipleSelection: true,
        selectionLimit: 10,
      });

      if (!result.canceled && result.assets?.length > 0) {
        const pickedUri = String(result.assets[0]?.uri ?? '').trim();
        if (pickedUri) {
          setPropertyBannerUriById((prev) => ({ ...prev, [selectedProperty.id]: pickedUri }));
          setIsPersistingImageEdit(true);
          const ok = await persistPropertyDetailEdits({ propertyId: selectedProperty.id, imageUri: pickedUri });
          setIsPersistingImageEdit(false);
          if (!ok) {
            Alert.alert('Image save failed', 'We updated the preview, but could not save the image to Supabase.');
          }
        }
      }
    } catch (error) {
      const details =
        error instanceof Error && error.message ? `\n\nDetails: ${error.message}` : '';
      Alert.alert('Error', `Something went wrong while opening the photo library.${details}`);
    } finally {
      setIsPersistingImageEdit(false);
    }
  }, [isPersistingImageEdit, persistPropertyDetailEdits, selectedProperty]);

  useEffect(() => {
    if (!selectedProperty) {
      setIsInlinePropertyEditMode(false);
      setPropertyAddressDraft('');
      setPropertySpecsDraft({ beds: '', baths: '', sqft: '', yearBuilt: '', propertyType: '' });
      return;
    }
    const baseAddress = String(propertyAddressOverrideById[selectedProperty.id] ?? selectedProperty.address ?? '').trim();
    const zillow = zillowSnapshots[selectedProperty.id];
    const specsOverride = propertySpecsOverrideById[selectedProperty.id];
    setIsInlinePropertyEditMode(false);
    setPropertyAddressDraft(baseAddress);
    setPropertySpecsDraft({
      beds: String(specsOverride?.beds ?? selectedProperty.beds ?? zillow?.beds ?? '').trim(),
      baths: String(specsOverride?.baths ?? selectedProperty.baths ?? zillow?.baths ?? '').trim(),
      sqft:
        String(
          specsOverride?.sqft ??
            selectedProperty.sqft ??
            zillow?.sqft ??
            '',
        ).trim(),
      yearBuilt: String(specsOverride?.yearBuilt ?? selectedProperty.yearBuilt ?? zillow?.yearBuilt ?? '').trim(),
      propertyType: String(specsOverride?.propertyType ?? zillow?.propertyType ?? selectedProperty.propertyType ?? '').trim(),
    });
  }, [propertyAddressOverrideById, propertySpecsOverrideById, selectedProperty, zillowSnapshots]);

  useEffect(() => {
    tabTransition.setValue(0);
    Animated.timing(tabTransition, {
      toValue: 1,
      duration: 210,
      easing: Easing.out(Easing.cubic),
      useNativeDriver: true,
    }).start();
  }, [operationsSubTab, tabTransition]);

  const tabTransitionStyle = {
    opacity: tabTransition,
    transform: [
      {
        translateX: tabTransition.interpolate({
          inputRange: [0, 1],
          outputRange: [10, 0],
        }),
      },
    ],
  };
  const initialRequests: RequestItem[] = [];
  const statusMeta: Record<
    'pending' | 'assigned' | 'onSite' | 'inProgress' | 'completed',
    { label: string; bg: string; text: string; heroLine: string }
  > = {
    pending: {
      label: 'Waiting for Vendor',
      bg: '#F1F5F9',
      text: '#64748B',
      heroLine: 'Waiting for vendor assignment',
    },
    assigned: {
      label: 'Vendor Assigned - En Route',
      bg: '#DBEAFE',
      text: '#1D4ED8',
      heroLine: 'ETA: 12 minutes',
    },
    onSite: {
      label: 'Tech On Site',
      bg: '#DCFCE7',
      text: '#15803D',
      heroLine: 'Tech arrived 18 minutes ago',
    },
    inProgress: {
      label: 'In Progress',
      bg: '#FEF3C7',
      text: '#B45309',
      heroLine: 'Crew is actively working on scope items',
    },
    completed: {
      label: 'Completed',
      bg: '#DCFCE7',
      text: '#15803D',
      heroLine: 'Work completed and report uploaded',
    },
  };
  const pipelineStages = [
    'Requested',
    'Assigned',
    'En Route',
    'On Site',
    'In Progress',
    'QA / Photos',
    'Completed',
    'Invoiced',
    'Paid',
  ];
  const stageNotes = [
    'Request submitted by operations lead.',
    'Vendor assigned and accepted the job.',
    'Vendor heading to property. ETA shared with stakeholders.',
    'Technician checked in on site and started prep.',
    'Work in progress with live photo updates.',
    'Quality check and progress photos reviewed.',
    'Job marked complete and completion report uploaded.',
    'Invoice sent and awaiting approval.',
    'Payment cleared and work order closed.',
  ];
  const [requests, setRequests] = useState<RequestItem[]>(initialRequests);
  const requestFilterBubbles = ['all', 'pending', 'inProgress', 'completed', 'urgent'] as const;
  const filteredRequests = useMemo(() => {
    const q = requestsSearch.trim().toLowerCase();
    return requests.filter((r) => {
      const matchesSearch =
        !q ||
        r.address.toLowerCase().includes(q) ||
        r.title.toLowerCase().includes(q) ||
        r.category.toLowerCase().includes(q);
      const matchesFilter =
        requestsFilter === 'all'
          ? true
          : requestsFilter === 'pending'
            ? r.status === 'pending'
            : requestsFilter === 'inProgress'
              ? ['assigned', 'onSite', 'inProgress'].includes(r.status)
              : requestsFilter === 'urgent'
                ? /urgent/i.test(r.title)
                : r.status === 'completed';
      return matchesSearch && matchesFilter;
    });
  }, [requests, requestsFilter, requestsSearch]);
  const selectedRequest = requests.find((x) => x.id === selectedRequestId) ?? null;
  const currentRequestStage = useMemo((): RequestStage => {
    if (!selectedRequest) return 'sent';
    return STAGE_FROM_STATUS[selectedRequest.status];
  }, [selectedRequest]);
  const nextFilterMap: Record<
    'all' | 'pending' | 'inProgress' | 'completed' | 'urgent',
    'all' | 'pending' | 'inProgress' | 'completed' | 'urgent'
  > =
    {
      all: 'pending',
      pending: 'inProgress',
      inProgress: 'completed',
      completed: 'urgent',
      urgent: 'all',
    };
  const filterLabelMap = {
    all: 'All',
    pending: 'Pending',
    inProgress: 'In Progress',
    completed: 'Completed',
    urgent: 'Urgent',
  } as const;
  const linkedProperty = selectedRequest
    ? operationsProperties.find((p) => p.address === selectedRequest.address) ?? null
    : null;
  const selectedRequestProperty = operationsProperties.find((p) => p.id === requestPropertyId) ?? null;
  const isIPhone = Platform.OS === 'ios' && !Platform.isPad;
  const closePropertyDetail = useCallback(() => {
    setSelectedPropertyId(null);
  }, [setSelectedPropertyId]);
  const closePropertyActions = useCallback(() => {
    Animated.timing(propertyActionsTranslateY, {
      toValue: 420,
      duration: 180,
      easing: Easing.out(Easing.cubic),
      useNativeDriver: true,
    }).start(({ finished }) => {
      if (finished) setPropertyActionsPropertyId(null);
    });
  }, [propertyActionsTranslateY]);
  const closeRequestDetail = useCallback(() => {
    setSelectedRequestId(null);
  }, [setSelectedRequestId]);
  const propertyActionsProperty = useMemo(
    () => operationsProperties.find((p) => p.id === propertyActionsPropertyId) ?? null,
    [operationsProperties, propertyActionsPropertyId],
  );
  const propertyActionsPanResponder = useMemo(
    () =>
      PanResponder.create({
        onMoveShouldSetPanResponder: (_evt, g) =>
          Math.abs(g.dy) > 6 && Math.abs(g.dy) > Math.abs(g.dx),
        onPanResponderMove: (_evt, g) => {
          if (g.dy > 0) propertyActionsTranslateY.setValue(g.dy);
        },
        onPanResponderRelease: (_evt, g) => {
          if (g.dy > 120 || g.vy > 1.05) {
            closePropertyActions();
            return;
          }
          Animated.spring(propertyActionsTranslateY, {
            toValue: 0,
            useNativeDriver: true,
            tension: 120,
            friction: 13,
          }).start();
        },
      }),
    [closePropertyActions, propertyActionsTranslateY],
  );
  const requestQuickActions = [
    'Schedule Maintenance',
    'Paint Interior / Exterior',
    'Deep Clean / Turnover',
    'Lawn & Landscaping',
    'AC / HVAC Service',
    'Roof or Exterior Repair',
    'Custom Job',
  ];

  useEffect(() => {
    if (operationsSubTab !== 'requests') {
      setSelectedRequestId(null);
      setShowCreateRequestFlow(false);
    }
  }, [operationsSubTab]);
  useEffect(() => {
    if (!propertyActionsPropertyId) return;
    propertyActionsTranslateY.setValue(420);
    Animated.timing(propertyActionsTranslateY, {
      toValue: 0,
      duration: 210,
      easing: Easing.out(Easing.cubic),
      useNativeDriver: true,
    }).start();
  }, [propertyActionsPropertyId, propertyActionsTranslateY]);
  useEffect(() => {
    if (operationsSubTab !== 'properties') {
      setIsPropertySelectionMode(false);
      setSelectedPropertyIds([]);
    }
  }, [operationsSubTab]);
  useEffect(() => {
    if (isPropertySelectionMode && selectedPropertyIds.length === 0) {
      setIsPropertySelectionMode(false);
    }
  }, [isPropertySelectionMode, selectedPropertyIds]);
  useEffect(() => {
    setSelectedPropertyIds((prev) => prev.filter((id) => operationsProperties.some((p) => p.id === id)));
  }, [operationsProperties]);

  useEffect(() => {
    if (operationsSubTab === 'requests' && requestCreateTrigger > 0) {
      setShowCreateRequestFlow(true);
    }
  }, [operationsSubTab, requestCreateTrigger]);

  useEffect(() => {
    const isLive = selectedRequest?.status === 'onSite' || selectedRequest?.status === 'inProgress';
    if (!isLive) {
      livePulse.setValue(1);
      return;
    }
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(livePulse, {
          toValue: 1.2,
          duration: 900,
          useNativeDriver: true,
        }),
        Animated.timing(livePulse, {
          toValue: 1,
          duration: 900,
          useNativeDriver: true,
        }),
      ]),
    );
    loop.start();
    return () => loop.stop();
  }, [livePulse, selectedRequest?.status]);
  const closeCreateRequestFlow = () => {
    setShowCreateRequestFlow(false);
    setCreateRequestStep(1);
    setRequestPropertyId(null);
    setRequestQuickAction('');
    setRequestTitleDraft('');
    setRequestDueBy('ASAP');
    setRequestNotes('');
  };
  const togglePropertySelection = (id: string) => {
    setSelectedPropertyIds((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
  };
  const enterPropertySelectionMode = (id: string) => {
    if (!isPropertySelectionMode) {
      setIsPropertySelectionMode(true);
      setSelectedPropertyIds([id]);
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    }
  };
  const exitPropertySelectionMode = () => {
    setIsPropertySelectionMode(false);
    setSelectedPropertyIds([]);
  };
  const handleDeleteSelectedProperties = () => {
    if (!selectedPropertyIds.length) return;
    Alert.alert(
      'Delete selected properties?',
      `This will remove ${selectedPropertyIds.length} propert${selectedPropertyIds.length === 1 ? 'y' : 'ies'}.`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete',
          style: 'destructive',
          onPress: () => {
            deleteOperationsProperties(selectedPropertyIds);
            exitPropertySelectionMode();
          },
        },
      ],
    );
  };

  const quickActionsByCategory: Record<string, { title: string; icon: keyof typeof Ionicons.glyphMap }[]> = {
    realtor: [
      { title: 'Schedule Maintenance', icon: 'construct-outline' },
      { title: 'Paint House / Interior', icon: 'color-palette-outline' },
      { title: 'Deep Clean / Turnover', icon: 'water-outline' },
      { title: 'Lawn / Landscaping', icon: 'leaf-outline' },
      { title: 'Staging Prep', icon: 'layers-outline' },
      { title: '+ Custom Job', icon: 'add' },
    ],
    flipper: [
      { title: 'Roof / Exterior Repair', icon: 'home-outline' },
      { title: 'AC / HVAC Service', icon: 'snow-outline' },
      { title: 'Flooring & Interior', icon: 'grid-outline' },
      { title: 'Paint House / Interior', icon: 'color-palette-outline' },
      { title: 'Schedule Maintenance', icon: 'construct-outline' },
      { title: '+ Custom Job', icon: 'add' },
    ],
    rental: [
      { title: 'Schedule Maintenance', icon: 'construct-outline' },
      { title: 'Lawn / Landscaping', icon: 'leaf-outline' },
      { title: 'AC / HVAC Service', icon: 'snow-outline' },
      { title: 'Deep Clean / Turnover', icon: 'water-outline' },
      { title: 'Roof / Exterior Repair', icon: 'home-outline' },
      { title: '+ Custom Job', icon: 'add' },
    ],
    shortTerm: [
      { title: 'Deep Clean / Turnover', icon: 'water-outline' },
      { title: 'Schedule Maintenance', icon: 'construct-outline' },
      { title: 'Paint House / Interior', icon: 'color-palette-outline' },
      { title: 'Lawn / Landscaping', icon: 'leaf-outline' },
      { title: 'AC / HVAC Service', icon: 'snow-outline' },
      { title: '+ Custom Job', icon: 'add' },
    ],
    other: [
      { title: 'Schedule Maintenance', icon: 'construct-outline' },
      { title: 'Paint House / Interior', icon: 'color-palette-outline' },
      { title: 'Deep Clean / Turnover', icon: 'water-outline' },
      { title: 'Lawn / Landscaping', icon: 'leaf-outline' },
      { title: 'Roof / Exterior Repair', icon: 'home-outline' },
      { title: '+ Custom Job', icon: 'add' },
    ],
  };

  const questionnaireProperty =
    selectedProperty ||
    (questionnairePropertyId
      ? operationsProperties.find((p) => p.id === questionnairePropertyId) ?? null
      : null) ||
    operationsProperties[0] ||
    null;
  const questionnairePropertyImage = useMemo(() => {
    if (!questionnaireProperty) return '';
    return resolvePropertyImageUrl(questionnaireProperty.id, questionnaireProperty.imageUrl);
  }, [questionnaireProperty, resolvePropertyImageUrl]);

  const selectedPrimaryUseCase = selectedProperty?.useCases?.[0] ?? 'other';
  const selectedQuickActions = quickActionsByCategory[selectedPrimaryUseCase] ?? quickActionsByCategory.other;
  const todayISO = useMemo(() => new Date().toISOString().slice(0, 10), []);
  const buildPeriodMarks = (start: string | null, end: string | null): Record<string, any> => {
    if (!start) return {};
    const realEnd = end ?? start;
    const [from, to] = start <= realEnd ? [start, realEnd] : [realEnd, start];
    const marks: Record<string, any> = {};
    const cursor = new Date(`${from}T00:00:00`);
    const endDate = new Date(`${to}T00:00:00`);
    while (cursor <= endDate) {
      const key = cursor.toISOString().slice(0, 10);
      const isStart = key === from;
      const isEnd = key === to;
      marks[key] = {
        startingDay: isStart,
        endingDay: isEnd,
        color: '#007AFF',
        textColor: '#FFFFFF',
      };
      cursor.setDate(cursor.getDate() + 1);
    }
    return marks;
  };
  const availabilityMarkedDates = useMemo(
    () => buildPeriodMarks(availabilityStart, availabilityEnd),
    [availabilityStart, availabilityEnd],
  );
  const estimateMarkedDates = useMemo(
    () => buildPeriodMarks(estimateVisitStart, estimateVisitEnd),
    [estimateVisitStart, estimateVisitEnd],
  );
  const propertyCategoryBubbles = ['all', 'realtor', 'flipper', 'rental', 'shortTerm', 'other'] as const;
  const propertiesByCategory = useMemo(() => {
    if (propertyCategoryFilter === 'all') return filteredOperationsProperties;
    return filteredOperationsProperties.filter((p) => p.useCases.includes(propertyCategoryFilter));
  }, [filteredOperationsProperties, propertyCategoryFilter]);
  const propertiesCount = propertiesByCategory.length;
  const portfolioValue = useMemo(
    () =>
      propertiesByCategory.reduce((sum, p, idx) => sum + (zillowSnapshots[p.id]?.zestimate ?? 425000 + idx * 115000), 0),
    [propertiesByCategory, zillowSnapshots],
  );
  const avgOccupancy = useMemo(() => {
    if (!propertiesByCategory.length) return 0;
    const total = propertiesByCategory.reduce((sum, _p, idx) => sum + (84 + (idx % 5) * 3), 0);
    return Math.round(total / propertiesByCategory.length);
  }, [propertiesByCategory]);
  const formatMoney = (value?: number) =>
    typeof value === 'number' && Number.isFinite(value) ? `$${Math.round(value).toLocaleString()}` : '-';
  /** Stable fingerprint so parent re-renders with a new array reference do not re-trigger enrichment. */
  const operationsPropertiesRef = useRef(operationsProperties);
  operationsPropertiesRef.current = operationsProperties;
  const propertySnapshotDeps = useMemo(
    () =>
      operationsProperties
        .map((p) => `${p.id}:${normalizeAddressForCacheKey(String(p.address ?? ''))}`)
        .sort()
        .join('|'),
    [operationsProperties],
  );
  useEffect(() => {
    let cancelled = false;
    const run = async () => {
      const ops = operationsPropertiesRef.current;
      const entries = await Promise.all(
        ops.map(async (p) => {
          const address = String(p.address ?? '').trim();
          if (!address) return [p.id, null] as const;
          try {
            const snap = await getOrFetchPropertyData(address);
            return [p.id, snap] as const;
          } catch {
            return [p.id, null] as const;
          }
        }),
      );
      const next: Record<string, ZillowPropertyData> = {};
      for (const [id, snap] of entries) {
        if (snap) next[id] = snap;
      }
      if (!cancelled) setZillowSnapshots(next);
    };
    run();
    return () => {
      cancelled = true;
    };
  }, [propertySnapshotDeps]);
  const handlePropertiesRefresh = useCallback(async () => {
    if (isPropertiesRefreshing) return;
    setIsPropertiesRefreshing(true);
    try {
      const next = await Promise.all(
        operationsProperties.map(async (p) => {
          const address = String(p.address ?? '').trim();
          if (!address) return [p.id, null] as const;
          try {
            const snap = await getOrFetchPropertyData(address);
            return [p.id, snap] as const;
          } catch {
            return [p.id, null] as const;
          }
        }),
      );
      const map: Record<string, ZillowPropertyData> = {};
      for (const [id, snap] of next) {
        if (snap) map[id] = snap;
      }
      setZillowSnapshots(map);
    } finally {
      setIsPropertiesRefreshing(false);
    }
  }, [isPropertiesRefreshing, operationsProperties]);
  const handleRequestsRefresh = useCallback(async () => {
    if (isRequestsRefreshing) return;
    setIsRequestsRefreshing(true);
    try {
      await new Promise((resolve) => setTimeout(resolve, 500));
    } finally {
      setIsRequestsRefreshing(false);
    }
  }, [isRequestsRefreshing]);
  const handleRangePick = (day: DateData, mode: 'availability' | 'estimate') => {
    const date = day.dateString;
    Haptics.selectionAsync();
    if (mode === 'availability') {
      if (!availabilityCalendarAnchor || (availabilityStart && availabilityEnd)) {
        setAvailabilityCalendarAnchor(date);
        setAvailabilityStart(date);
        setAvailabilityEnd(null);
        return;
      }
      const [start, end] = availabilityCalendarAnchor <= date
        ? [availabilityCalendarAnchor, date]
        : [date, availabilityCalendarAnchor];
      setAvailabilityStart(start);
      setAvailabilityEnd(end);
      setAvailabilityCalendarAnchor(null);
      return;
    }
    if (!estimateCalendarAnchor || (estimateVisitStart && estimateVisitEnd)) {
      setEstimateCalendarAnchor(date);
      setEstimateVisitStart(date);
      setEstimateVisitEnd(null);
      return;
    }
    const [start, end] = estimateCalendarAnchor <= date ? [estimateCalendarAnchor, date] : [date, estimateCalendarAnchor];
    setEstimateVisitStart(start);
    setEstimateVisitEnd(end);
    setEstimateCalendarAnchor(null);
  };
  const isAvailabilityValid = Boolean(availabilityStart && availabilityEnd);
  const isEstimateStepValid =
    !allowOnSiteVisit || Boolean(estimateVisitStart && estimateVisitEnd && estimateVisitTimeStart && estimateVisitTimeEnd);
  const isAccessStepValid =
    !allowOnSiteVisit || !allowEstimateWithoutPresence || Boolean(accessInstructions.trim());
  const questionnaireTotalSteps = 6;
  const format24Hour = (date: Date) => {
    const hh = String(date.getHours()).padStart(2, '0');
    const mm = String(date.getMinutes()).padStart(2, '0');
    return `${hh}:${mm}`;
  };
  const format12Hour = (value: string) => {
    const [h, m] = value.split(':').map((part) => Number(part));
    if (Number.isNaN(h) || Number.isNaN(m)) return value;
    const period = h >= 12 ? 'PM' : 'AM';
    const hour12 = h % 12 || 12;
    return `${hour12}:${String(m).padStart(2, '0')} ${period}`;
  };
  const parseTimeToDate = (value: string) => {
    const [h, m] = value.split(':').map((part) => Number(part));
    const date = new Date();
    if (!Number.isNaN(h) && !Number.isNaN(m)) {
      date.setHours(h, m, 0, 0);
    }
    return date;
  };
  const openTimePicker = (field: 'start' | 'end' | 'estimateStart' | 'estimateEnd') => {
    setActiveTimeField(field);
    const value =
      field === 'start'
        ? customTimeStart
        : field === 'end'
          ? customTimeEnd
          : field === 'estimateStart'
            ? estimateVisitTimeStart
            : estimateVisitTimeEnd;
    setTimePickerDraft(parseTimeToDate(value));
    setTimePickerVisible(true);
  };

  return (
    <>
      {!selectedProperty && !selectedRequest
        ? renderOperationsTopStrip({
            operationsSearch: operationsSubTab === 'properties' ? operationsPropertySearch : requestsSearch,
            setOperationsSearch:
              operationsSubTab === 'properties' ? setOperationsPropertySearch : setRequestsSearch,
            filterLabel: operationsSubTab === 'properties' ? 'Filter' : filterLabelMap[requestsFilter],
            onPressFilter:
              operationsSubTab === 'properties'
                ? () => {}
                : () => setRequestsFilter((x) => nextFilterMap[x]),
            isSelectionMode: operationsSubTab === 'properties' && isPropertySelectionMode,
            selectedCount: selectedPropertyIds.length,
            onCancelSelection: exitPropertySelectionMode,
            onDeleteSelection: handleDeleteSelectedProperties,
          })
        : null}
      <Animated.View
        style={[
          tabTransitionStyle,
          { flex: 1, minHeight: 0, overflow: 'visible', backgroundColor: '#EEF2FF' },
        ]}
      >
        <View style={styles.opsTabPaneFullBleed}>
        {operationsSubTab === 'properties' ? (
          <View style={{ flex: 1, minHeight: 0, overflow: 'visible' }}>
            <ScrollView
              style={{ flex: 1 }}
              contentContainerStyle={{ paddingBottom: 24 }}
              showsVerticalScrollIndicator={false}
              contentInsetAdjustmentBehavior="never"
              automaticallyAdjustContentInsets={false}
              refreshControl={
                Platform.OS === 'ios' ? (
                  <RefreshControl refreshing={isPropertiesRefreshing} onRefresh={handlePropertiesRefresh} />
                ) : undefined
              }
              pointerEvents={selectedProperty ? 'none' : 'auto'}
            >
              <View style={styles.opsPropertyGrid}>
                <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.opsPropertyBubbleRow}>
                  {propertyCategoryBubbles.map((bubble) => {
                    const selected = propertyCategoryFilter === bubble;
                    const label =
                      bubble === 'all'
                        ? 'All'
                        : propertyUseCaseLabel[bubble as keyof typeof propertyUseCaseLabel] || String(bubble);
                    return (
                      <Pressable
                        key={bubble}
                        style={[styles.opsPropertyBubble, selected && styles.opsPropertyBubbleActive]}
                        onPress={() => setPropertyCategoryFilter(bubble)}
                      >
                        <Text style={[styles.opsPropertyBubbleText, selected && styles.opsPropertyBubbleTextActive]}>
                          {label}
                        </Text>
                      </Pressable>
                    );
                  })}
                </ScrollView>
                <View style={styles.opsPropertyMetricRowStatic}>
                  <View style={styles.opsPropertyMetricCard}>
                    <Text style={styles.opsPropertyMetricLabel}>Properties</Text>
                    <Text style={styles.opsPropertyMetricValue}>{propertiesCount}</Text>
                  </View>
                  <View style={styles.opsPropertyMetricCard}>
                    <Text style={styles.opsPropertyMetricLabel}>Portfolio Value</Text>
                    <Text style={styles.opsPropertyMetricValue}>${(portfolioValue / 1000000).toFixed(1)}M</Text>
                  </View>
                  <View style={styles.opsPropertyMetricCard}>
                    <Text style={styles.opsPropertyMetricLabel}>Avg. Occupancy</Text>
                    <Text style={styles.opsPropertyMetricValue}>{avgOccupancy}%</Text>
                  </View>
                </View>
                {propertiesByCategory.length === 0 ? (
                  <View style={styles.opsPropertyEmpty}>
                    <View style={styles.opsPropertyEmptyIconWrap}>
                      <Ionicons name="home-outline" size={26} color="#475569" />
                    </View>
                    <Text style={styles.opsPropertyEmptyTitle}>You have added no properties yet</Text>
                    <Text style={styles.opsPropertyEmptySubtext}>
                      When you add properties they will appear here and you will be able to send vendor requests
                    </Text>
                  </View>
                ) : (
                  <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.opsPropertyRail}>
                    {propertiesByCategory.map((p) => (
                      (() => {
                        const zillow = zillowSnapshots[p.id];
                        const beds = p.beds ?? zillow?.beds;
                        const baths = p.baths ?? zillow?.baths;
                        const sqft = p.sqft ?? zillow?.sqft;
                        const imageUri = resolvePropertyBannerUri(p.id);
                        const statusText = (p.status?.trim() || 'Owned').slice(0, 18);
                        const lastUpdatedText = 'Last updated recently';
                        return (
                      <View key={p.id} style={styles.opsPropertyCardCellRail}>
                        <Pressable
                          style={({ pressed }) => [styles.opsPropertyCard, pressed && { opacity: 0.92 }]}
                          onPress={() => {
                            if (skipNextPropertyCardPressRef.current) {
                              skipNextPropertyCardPressRef.current = false;
                              return;
                            }
                            if (propertyActionsPropertyId) {
                              closePropertyActions();
                              return;
                            }
                            if (isPropertySelectionMode) {
                              togglePropertySelection(p.id);
                              return;
                            }
                            setSelectedPropertyId(p.id);
                          }}
                          onLongPress={() => enterPropertySelectionMode(p.id)}
                          delayLongPress={260}
                          accessibilityRole="button"
                          accessibilityLabel={`${p.name}, ${p.address}`}
                        >
                          <Pressable
                            style={({ pressed }) => [styles.opsPropertyEditBtn, pressed && { opacity: 0.82 }]}
                            onPressIn={() => {
                              skipNextPropertyCardPressRef.current = true;
                            }}
                            onPress={() => {
                              setPropertyActionsPropertyId(p.id);
                            }}
                            accessibilityRole="button"
                            accessibilityLabel={`Actions for ${p.name}`}
                          >
                            <Ellipsis size={16} color="#1E293B" strokeWidth={2.2} />
                          </Pressable>
                          <View style={styles.opsPropertyCardInnerVertical}>
                            <View style={styles.opsPropertyThumbTopBanner}>
                              {isHttpImageUrl(imageUri) ? (
                                <Image
                                  source={{ uri: imageUri }}
                                  style={styles.opsPropertyThumbImage}
                                  accessibilityRole="image"
                                  accessibilityLabel={`${p.name} property image`}
                                />
                              ) : (
                                <View
                                  style={{
                                    flex: 1,
                                    width: '100%',
                                    alignItems: 'center',
                                    justifyContent: 'center',
                                    gap: 6,
                                    paddingHorizontal: 10,
                                  }}
                                  accessibilityRole="image"
                                  accessibilityLabel="No property image"
                                >
                                  <Ionicons name="image-outline" size={30} color="#94A3B8" />
                                  <Text style={{ color: '#94A3B8', fontSize: 11, fontWeight: '600', textAlign: 'center' }}>
                                    You don&apos;t currently have an image for this property
                                  </Text>
                                </View>
                              )}
                              <View style={styles.opsPropertyCardStatusBadge}>
                                <Text style={styles.opsPropertyCardStatusBadgeText}>{statusText}</Text>
                              </View>
                            </View>
                            <View style={styles.opsPropertyCardContentVertical}>
                              <Text style={styles.opsPropertyCardName} numberOfLines={1}>
                                {p.name}
                              </Text>
                              <Text style={styles.opsPropertyCardAddress} numberOfLines={2}>
                                {p.address}
                              </Text>
                              <View style={styles.opsPropertyCardStatsRow}>
                                <View style={styles.opsPropertyCardStatItem}>
                                  <Text style={styles.opsPropertyCardStatLabel}>Beds</Text>
                                  <Text style={styles.opsPropertyCardStatValue}>
                                    {typeof beds === 'number' && Number.isFinite(beds) ? beds : '—'}
                                  </Text>
                                </View>
                                <View style={styles.opsPropertyCardStatItem}>
                                  <Text style={styles.opsPropertyCardStatLabel}>Baths</Text>
                                  <Text style={styles.opsPropertyCardStatValue}>
                                    {typeof baths === 'number' && Number.isFinite(baths) ? baths : '—'}
                                  </Text>
                                </View>
                                <View style={styles.opsPropertyCardStatItem}>
                                  <Text style={styles.opsPropertyCardStatLabel}>Sq Ft</Text>
                                  <Text style={styles.opsPropertyCardStatValue}>
                                    {typeof sqft === 'number' && Number.isFinite(sqft) ? Math.round(sqft).toLocaleString() : '—'}
                                  </Text>
                                </View>
                              </View>
                              <Text style={styles.opsPropertyCardUpdatedText}>{lastUpdatedText}</Text>
                            </View>
                          </View>
                          {isPropertySelectionMode && selectedPropertyIds.includes(p.id) && (
                            <>
                              <View
                                style={{
                                  ...StyleSheet.absoluteFillObject,
                                  backgroundColor: 'rgba(37,99,235,0.2)',
                                  borderRadius: 14,
                                }}
                              />
                              <View
                                style={{
                                  position: 'absolute',
                                  top: 8,
                                  left: 8,
                                  width: 24,
                                  height: 24,
                                  borderRadius: 12,
                                  backgroundColor: '#1D4ED8',
                                  alignItems: 'center',
                                  justifyContent: 'center',
                                }}
                              >
                                <Ionicons name="checkmark" size={15} color="#FFFFFF" />
                              </View>
                            </>
                          )}
                        </Pressable>
                      </View>
                        );
                      })()
                    ))}
                  </ScrollView>
                )}
              </View>
            </ScrollView>
            {propertyActionsProperty ? (
              <Modal
                visible={Boolean(propertyActionsProperty)}
                transparent
                animationType="none"
                onRequestClose={closePropertyActions}
              >
                <Pressable style={styles.opsActionSheetBackdrop} onPress={closePropertyActions}>
                  <Animated.View
                    style={[styles.opsActionSheetBackdropDim, { opacity: propertyActionsBackdropOpacity }]}
                  />
                </Pressable>
                <Animated.View
                  style={[
                    styles.opsActionSheetCard,
                    { transform: [{ translateY: propertyActionsTranslateY }] },
                  ]}
                  {...propertyActionsPanResponder.panHandlers}
                >
                  <View style={styles.opsActionSheetGrabber} />
                  <View style={styles.rowBetween}>
                    <Text style={styles.opsActionSheetTitle}>More actions...</Text>
                    <Pressable
                      style={({ pressed }) => [styles.opsActionSheetCloseBtn, pressed && { opacity: 0.8 }]}
                      onPress={closePropertyActions}
                    >
                      <Ionicons name="close" size={18} color="#334155" />
                    </Pressable>
                  </View>
                  <ScrollView
                    horizontal
                    showsHorizontalScrollIndicator={false}
                    contentContainerStyle={styles.opsActionSheetSocialRow}
                  >
                    {[
                      { icon: 'logo-whatsapp', bg: '#22C55E' },
                      { icon: 'chatbubble', bg: '#4ADE80' },
                      { icon: 'add-circle', bg: '#8B5CF6' },
                      { icon: 'logo-instagram', bg: '#EC4899' },
                      { icon: 'logo-twitter', bg: '#0EA5E9' },
                      { icon: 'ellipsis-horizontal', bg: '#E2E8F0', color: '#334155' },
                    ].map((x, idx) => (
                      <View key={`social-${idx}`} style={[styles.opsActionSheetSocialIcon, { backgroundColor: x.bg }]}>
                        <Ionicons name={x.icon as any} size={24} color={x.color || '#FFFFFF'} />
                      </View>
                    ))}
                  </ScrollView>
                  <Text style={styles.opsActionSheetHint}>
                    Your username stays hidden when you share outside the app.
                  </Text>
                  <View style={styles.opsActionSheetDivider} />
                  <Pressable
                    style={({ pressed }) => [styles.opsActionSheetRow, pressed && { opacity: 0.84 }]}
                    onPress={() => {
                      closePropertyActions();
                      openEditPropertyFlow(propertyActionsProperty);
                    }}
                  >
                    <View style={[styles.opsActionSheetActionIconWrap, styles.opsActionSheetActionIconWrapEdit]}>
                      <SquarePen size={22} color="#1E3A8A" strokeWidth={2.1} />
                    </View>
                    <Text style={styles.opsActionSheetRowText}>Edit</Text>
                  </Pressable>
                  <Pressable
                    style={({ pressed }) => [styles.opsActionSheetRow, pressed && { opacity: 0.84 }]}
                    onPress={async () => {
                      try {
                        await Share.share({
                          message: `${propertyActionsProperty.name}\n${propertyActionsProperty.address}`,
                        });
                      } catch {
                        // ignore canceled share
                      }
                      closePropertyActions();
                    }}
                  >
                    <View style={[styles.opsActionSheetActionIconWrap, styles.opsActionSheetActionIconWrapShare]}>
                      <Send size={22} color="#0F766E" strokeWidth={2.1} />
                    </View>
                    <Text style={styles.opsActionSheetRowText}>Share as post</Text>
                  </Pressable>
                  <Pressable
                    style={({ pressed }) => [styles.opsActionSheetRow, pressed && { opacity: 0.84 }]}
                    onPress={() => {
                      deleteOperationsProperties([propertyActionsProperty.id]);
                      closePropertyActions();
                    }}
                  >
                    <View style={[styles.opsActionSheetActionIconWrap, styles.opsActionSheetActionIconWrapDanger]}>
                      <Trash2 size={22} color="#B91C1C" strokeWidth={2.1} />
                    </View>
                    <Text style={styles.opsActionSheetRowTextDanger}>Delete</Text>
                  </Pressable>
                </Animated.View>
              </Modal>
            ) : null}
            {selectedProperty ? (
              <Modal
                visible={Boolean(selectedProperty)}
                transparent
                animationType="none"
                onRequestClose={closePropertyDetail}
              >
                <NavigationIndependentTree>
                  <NavigationContainer ref={propertyNavRef} onReady={() => propertyNavRef.navigate('detail')}>
                    <DetailStack.Navigator
                    screenOptions={{
                      headerShown: false,
                      presentation: 'card',
                      gestureEnabled: true,
                      fullScreenGestureEnabled: false,
                      animationMatchesGesture: true,
                      animation: 'default',
                      contentStyle: { backgroundColor: 'transparent' },
                    }}
                  >
                    <DetailStack.Screen name="root">
                      {() => <View style={{ flex: 1, backgroundColor: 'transparent' }} />}
                    </DetailStack.Screen>
                    <DetailStack.Screen
                      name="detail"
                      listeners={{
                        beforeRemove: () => closePropertyDetail(),
                      }}
                    >
                      {() => {
                            const win = Dimensions.get('window');
                            const heroBody = Math.round(Math.min(400, Math.max(268, win.height * 0.42)));
                            const bannerHeight = heroBody + insets.top;
                            const sheetOverlap = 56;
                            const heroTapTopInset = insets.top + 72;
                            const heroBottomLift = 42;
                            const bannerUri = resolvePropertyBannerUri(selectedProperty.id);
                            const hasImage = isHttpImageUrl(bannerUri);
                            const displayAddress = String(
                              propertyAddressOverrideById[selectedProperty.id] ?? selectedProperty.address ?? '',
                            ).trim() || selectedProperty.address;
                            const specsOverride = propertySpecsOverrideById[selectedProperty.id];
                            const zillow = zillowSnapshots[selectedProperty.id];
                            const statusShort = (selectedProperty.status?.trim() || 'Active').slice(0, 16);
                            const beds = String(
                              specsOverride?.beds ?? selectedProperty.beds ?? zillow?.beds ?? '',
                            ).trim() || '—';
                            const baths = String(
                              specsOverride?.baths ?? selectedProperty.baths ?? zillow?.baths ?? '',
                            ).trim() || '—';
                            const sqftRaw = String(
                              specsOverride?.sqft ??
                                selectedProperty.sqft ??
                                zillow?.sqft ??
                                '',
                            ).trim();
                            const sqftNum = Number(sqftRaw);
                            const sqftLabel =
                              sqftRaw && Number.isFinite(sqftNum)
                                ? `${Math.round(sqftNum).toLocaleString()}`
                                : '—';
                            const yearVal = String(
                              specsOverride?.yearBuilt ?? selectedProperty.yearBuilt ?? zillow?.yearBuilt ?? '',
                            ).trim() || '—';
                            const typeVal = String(
                              specsOverride?.propertyType ?? zillow?.propertyType ?? selectedProperty.propertyType ?? '',
                            ).trim() || '—';
                            const priceMain = formatMoney(
                              zillow?.zestimate,
                            );
                            const rentMo = formatMoney(
                              zillow?.rentZestimate,
                            );
                            const heroStatChipContents = [
                              { label: 'Status', value: statusShort },
                              { label: 'Rent / mo', value: rentMo },
                            ] as const;
                            const heroAddressRow = (photo: boolean) => (
                              <View style={styles.opsPropertyDetailHeroAddressRow}>
                                {isInlinePropertyEditMode ? (
                                  <TextInput
                                    value={propertyAddressDraft}
                                    onChangeText={setPropertyAddressDraft}
                                    placeholder="Enter property address"
                                    placeholderTextColor={photo ? 'rgba(255,255,255,0.62)' : '#94A3B8'}
                                    multiline
                                    maxLength={180}
                                    autoFocus
                                    style={photo ? styles.opsPropertyDetailHeroAddressInputDark : styles.opsPropertyDetailHeroAddressInput}
                                  />
                                ) : (
                                  <Text
                                    style={photo ? styles.opsPropertyDetailHeroAddressLarge : styles.opsPropertyDetailHeroAddressLargeOnLight}
                                    numberOfLines={3}
                                  >
                                    {displayAddress}
                                  </Text>
                                )}
                                <View style={photo ? styles.opsPropertyDetailHeroPricePill : styles.opsPropertyDetailHeroPricePillMuted}>
                                  <Text style={photo ? styles.opsPropertyDetailHeroPriceValue : styles.opsPropertyDetailHeroPriceValueMuted}>
                                    {priceMain}
                                  </Text>
                                  <Text style={photo ? styles.opsPropertyDetailHeroPriceSub : styles.opsPropertyDetailHeroPriceSubMuted}>
                                    Est. value
                                  </Text>
                                </View>
                              </View>
                            );
                            const heroTopActions = (photo: boolean) => (
                              <View pointerEvents="box-none" style={[styles.opsPropertyDetailHeroNav, { top: insets.top + 8, zIndex: 60 }]}>
                                <Pressable
                                  hitSlop={12}
                                  onPressIn={closePropertyDetail}
                                  onPress={closePropertyDetail}
                                  style={[
                                    styles.opsPropertyDetailHeroIconBtn,
                                    !photo && {
                                      width: 48,
                                      height: 48,
                                      borderRadius: 24,
                                      backgroundColor: '#FFFFFF',
                                      borderColor: '#CBD5E1',
                                    },
                                  ]}
                                  accessibilityRole="button"
                                  accessibilityLabel="Back"
                                >
                                  <Ionicons name="chevron-back" size={26} color={photo ? '#FFFFFF' : '#0F172A'} />
                                </Pressable>
                                <Pressable
                                  hitSlop={12}
                                  onPressIn={async () => {
                                    if (isPersistingInlineEdits || isPersistingImageEdit) return;
                                    if (isInlinePropertyEditMode) {
                                      const nextAddress = String(propertyAddressDraft ?? '').trim();
                                      if (!nextAddress) {
                                        Alert.alert('Address required', 'Please type a valid property address.');
                                        return;
                                      }
                                      setPropertyAddressOverrideById((prev) => ({
                                        ...prev,
                                        [selectedProperty.id]: nextAddress,
                                      }));
                                      setPropertySpecsOverrideById((prev) => ({
                                        ...prev,
                                        [selectedProperty.id]: {
                                          beds: String(propertySpecsDraft.beds ?? '').trim(),
                                          baths: String(propertySpecsDraft.baths ?? '').trim(),
                                          sqft: String(propertySpecsDraft.sqft ?? '').trim(),
                                          yearBuilt: String(propertySpecsDraft.yearBuilt ?? '').trim(),
                                          propertyType: String(propertySpecsDraft.propertyType ?? '').trim(),
                                        },
                                      }));
                                      try {
                                        setIsPersistingInlineEdits(true);
                                        const ok = await persistPropertyDetailEdits({
                                          propertyId: selectedProperty.id,
                                          address: nextAddress,
                                          propertyType: String(propertySpecsDraft.propertyType ?? '').trim(),
                                          beds: String(propertySpecsDraft.beds ?? '').trim(),
                                          baths: String(propertySpecsDraft.baths ?? '').trim(),
                                          sqft: String(propertySpecsDraft.sqft ?? '').trim(),
                                          yearBuilt: String(propertySpecsDraft.yearBuilt ?? '').trim(),
                                          imageUri: String(propertyBannerUriById[selectedProperty.id] ?? '').trim() || undefined,
                                        });
                                        if (!ok) {
                                          Alert.alert('Save failed', 'Could not save property updates to Supabase.');
                                          return;
                                        }
                                      } finally {
                                        setIsPersistingInlineEdits(false);
                                      }
                                      setIsInlinePropertyEditMode(false);
                                      return;
                                    }
                                    setPropertyAddressDraft(displayAddress);
                                    setPropertySpecsDraft({
                                      beds: String(specsOverride?.beds ?? selectedProperty.beds ?? zillow?.beds ?? '').trim(),
                                      baths: String(specsOverride?.baths ?? selectedProperty.baths ?? zillow?.baths ?? '').trim(),
                                      sqft: sqftRaw,
                                      yearBuilt: String(specsOverride?.yearBuilt ?? selectedProperty.yearBuilt ?? zillow?.yearBuilt ?? '').trim(),
                                      propertyType: String(specsOverride?.propertyType ?? zillow?.propertyType ?? selectedProperty.propertyType ?? '').trim(),
                                    });
                                    setIsInlinePropertyEditMode(true);
                                  }}
                                  style={[
                                    styles.opsPropertyDetailHeroPillBtn,
                                    !photo && {
                                      minHeight: 46,
                                      paddingHorizontal: 18,
                                      backgroundColor: '#FFFFFF',
                                      borderColor: '#CBD5E1',
                                    },
                                    (isPersistingInlineEdits || isPersistingImageEdit) && { opacity: 0.72 },
                                  ]}
                                  accessibilityRole="button"
                                  accessibilityLabel="Edit property"
                                >
                                  <Text style={photo ? styles.opsPropertyDetailHeroPillText : styles.opsPropertyDetailHeroPillTextDark}>
                                    {isPersistingInlineEdits || isPersistingImageEdit ? 'Saving…' : isInlinePropertyEditMode ? 'Save' : 'Edit'}
                                  </Text>
                                </Pressable>
                              </View>
                            );
                            const heroBottom = (photo: boolean) => (
                              <View
                                pointerEvents={photo ? 'box-none' : 'none'}
                                style={[
                                  styles.opsPropertyDetailHeroBottom,
                                  { bottom: heroBottomLift },
                                ]}
                              >
                                <View style={styles.opsPropertyDetailStatRow}>
                                  {heroStatChipContents.map((c) => (
                                    <View
                                      key={c.label}
                                      style={photo ? styles.opsPropertyDetailStatChip : styles.opsPropertyDetailStatChipMuted}
                                    >
                                      <Text
                                        style={
                                          photo
                                            ? styles.opsPropertyDetailStatChipLabel
                                            : styles.opsPropertyDetailStatChipLabelMuted
                                        }
                                      >
                                        {c.label}
                                      </Text>
                                      <Text
                                        numberOfLines={1}
                                        style={
                                          photo
                                            ? styles.opsPropertyDetailStatChipValue
                                            : styles.opsPropertyDetailStatChipValueMuted
                                        }
                                      >
                                        {c.value}
                                      </Text>
                                    </View>
                                  ))}
                                </View>
                                {heroAddressRow(photo)}
                              </View>
                            );
                            const startPropertyJobRequest = (rawTitle: string) => {
                              const jobTitle = rawTitle.replace(/^\+\s*/, '').trim();
                              const isCustomJob = /^custom job$/i.test(jobTitle);
                              const requiresEstimateVisit =
                                /roof|exterior|ac|hvac|custom|electrical|plumbing|inspection/i.test(jobTitle);
                              setPropertyRequestStep(1);
                              setPropertyRequestJobType(jobTitle);
                              setPropertyRequestJobTypeIsCustom(isCustomJob);
                              setPropertyRequestScope('');
                              setAvailabilityStart(null);
                              setAvailabilityEnd(null);
                              setPreferredTimeSlots(['flexible']);
                              setCustomTimeStart('09:00');
                              setCustomTimeEnd('17:00');
                              setPropertyRequestPhotosCount(0);
                              setRequiresOnSiteVisitStep(requiresEstimateVisit);
                              setAllowOnSiteVisit(requiresEstimateVisit);
                              setEstimateVisitStart(null);
                              setEstimateVisitEnd(null);
                              setEstimateVisitTimeStart('09:00');
                              setEstimateVisitTimeEnd('17:00');
                              setEstimateCalendarAnchor(null);
                              setPropertyOccupancy('furnishedOccupied');
                              setAllowEstimateWithoutPresence(false);
                              setAccessInstructions('');
                              setAvailabilityCalendarAnchor(null);
                              setQuestionnairePropertyId(selectedProperty?.id ?? null);
                              setShowPropertyRequestQuestionnaire(true);
                              closePropertyDetail();
                            };
                            return (
                          <SafeAreaView style={[styles.opsRequestFullScreen, { flex: 1 }]} edges={['left', 'right']}>
                            {/*
                              HeroShell
                                └── hasImage ? <View> : <Pressable>   ← shell body: Pressable only when no photo URI
                                      ├── Placeholder (icon + “Tap to add…”)
                                      └── ChromeLayer (box-none): Back, Edit, …, bottom stats
                            */}
                            <View style={[styles.opsPropertyDetailHeroShell, { height: bannerHeight }]}>
                              {!hasImage ? (
                                <View style={styles.opsPropertyDetailHeroPressableShell}>
                                  <View pointerEvents="none" style={styles.opsPropertyDetailHeroPlaceholderLayer}>
                                    <LinearGradient
                                      pointerEvents="none"
                                      colors={['rgba(255,255,255,0.05)', 'rgba(15,23,42,0.28)', 'rgba(15,23,42,0.72)']}
                                      locations={[0.05, 0.58, 1]}
                                      style={StyleSheet.absoluteFillObject}
                                    />
                                    <View
                                      style={{
                                        position: 'absolute',
                                        left: 0,
                                        right: 0,
                                        top: '40%',
                                        alignItems: 'center',
                                        paddingHorizontal: 24,
                                      }}
                                    >
                                      <Ionicons name="image-outline" size={34} color="#94A3B8" />
                                      <Text
                                        style={{
                                          marginTop: 10,
                                          color: '#94A3B8',
                                          fontSize: 11,
                                          fontWeight: '600',
                                          textAlign: 'center',
                                        }}
                                      >
                                        Tap to add a photo
                                      </Text>
                                    </View>
                                  </View>
                                  <Pressable
                                    style={[StyleSheet.absoluteFillObject, { top: heroTapTopInset }]}
                                    collapsable={false}
                                  onPressIn={() => void handleAddPropertyStripPhotos()}
                                  onPress={() => void handleAddPropertyStripPhotos()}
                                    onLongPress={() =>
                                      Alert.alert(
                                        'Photo Add Troubleshooting',
                                        'If tapping does nothing:\n1) Fully close and reopen the app.\n2) iOS Settings > Privacy & Security > Photos > allow access for this app.\n3) In app Settings, disable Guided Access/Touch accommodations if enabled.\n4) Try the + Add button in the strip as a fallback.'
                                      )
                                    }
                                    hitSlop={{ top: 16, bottom: 16, left: 16, right: 16 }}
                                    accessibilityRole="button"
                                    accessibilityLabel="Add property image"
                                  />
                                  <View pointerEvents="box-none" style={styles.opsPropertyDetailHeroChromeLayer}>
                                    {heroBottom(true)}
                                  </View>
                                </View>
                              ) : (
                                <View style={{ flex: 1 }}>
                                  <ImageBackground source={{ uri: bannerUri }} style={{ flex: 1 }} resizeMode="cover">
                                    {isInlinePropertyEditMode ? (
                                      <Pressable
                                        style={[StyleSheet.absoluteFillObject, { top: heroTapTopInset, zIndex: 10 }]}
                                        onPressIn={() => void handleAddPropertyStripPhotos()}
                                        onPress={() => void handleAddPropertyStripPhotos()}
                                        accessibilityRole="button"
                                        accessibilityLabel="Change property image"
                                      />
                                    ) : null}
                                    <LinearGradient
                                      pointerEvents="none"
                                      colors={['rgba(15,23,42,0.06)', 'rgba(15,23,42,0.45)', 'rgba(15,23,42,0.88)']}
                                      locations={[0, 0.45, 1]}
                                      style={StyleSheet.absoluteFillObject}
                                    />
                                    <View pointerEvents="box-none" style={styles.opsPropertyDetailHeroChromeLayer}>
                                      {heroBottom(true)}
                                    </View>
                                  </ImageBackground>
                                </View>
                              )}
                              {heroTopActions(hasImage)}
                            </View>

                          <ScrollView
                            style={[styles.opsPropertyDetailBodyScroll, { marginTop: -sheetOverlap }]}
                            contentContainerStyle={{
                              flexGrow: 1,
                              paddingBottom: isIPhone ? 32 : 24,
                            }}
                            contentInsetAdjustmentBehavior="never"
                            bounces={Platform.OS === 'ios'}
                            overScrollMode={Platform.OS === 'android' ? 'always' : 'never'}
                            scrollEventThrottle={16}
                            showsVerticalScrollIndicator
                            keyboardShouldPersistTaps="handled"
                          >
                            <View style={[styles.opsPropertyDetailBodySheet, { paddingTop: sheetOverlap + 12 }]}>
                            <View style={styles.opsPropertyDetailQuickActionGrid}>
                              {selectedQuickActions.slice(0, 6).map((action) => {
                                const label = action.title.replace(/^\+\s*/, '').trim();
                                return (
                                  <Pressable
                                    key={action.title}
                                    accessibilityRole="button"
                                    accessibilityLabel={`Start ${label} request`}
                                    hitSlop={8}
                                    onPress={() => startPropertyJobRequest(action.title)}
                                    style={({ pressed }) => [styles.opsPropertyDetailQuickActionBubble, pressed && { opacity: 0.86 }]}
                                  >
                                    <Text style={styles.opsPropertyDetailQuickActionBubbleText} numberOfLines={2}>
                                      {label}
                                    </Text>
                                  </Pressable>
                                );
                              })}
                            </View>

                            <Text style={styles.opsPropertyDetailSectionTitle}>Property specs</Text>
                            <View style={styles.opsPropertyDetailSpecsGrid}>
                              <View style={styles.opsPropertyDetailSpecRow}>
                                <View style={styles.opsPropertyDetailSpecCell}>
                                  <Text style={styles.opsPropertyDetailSpecLabel}>Beds</Text>
                                  {isInlinePropertyEditMode ? (
                                    <TextInput
                                      value={propertySpecsDraft.beds}
                                      onChangeText={(value) => setPropertySpecsDraft((prev) => ({ ...prev, beds: value }))}
                                      keyboardType="numbers-and-punctuation"
                                      style={styles.opsPropertyDetailSpecValueInput}
                                    />
                                  ) : (
                                    <Text style={styles.opsPropertyDetailSpecValue}>{beds}</Text>
                                  )}
                                </View>
                                <View style={[styles.opsPropertyDetailSpecCell, styles.opsPropertyDetailSpecCellLastCol]}>
                                  <Text style={styles.opsPropertyDetailSpecLabel}>Baths</Text>
                                  {isInlinePropertyEditMode ? (
                                    <TextInput
                                      value={propertySpecsDraft.baths}
                                      onChangeText={(value) => setPropertySpecsDraft((prev) => ({ ...prev, baths: value }))}
                                      keyboardType="numbers-and-punctuation"
                                      style={styles.opsPropertyDetailSpecValueInput}
                                    />
                                  ) : (
                                    <Text style={styles.opsPropertyDetailSpecValue}>{baths}</Text>
                                  )}
                                </View>
                              </View>
                              <View style={styles.opsPropertyDetailSpecRow}>
                                <View style={[styles.opsPropertyDetailSpecCell, styles.opsPropertyDetailSpecCellLastRow]}>
                                  <Text style={styles.opsPropertyDetailSpecLabel}>Living area</Text>
                                  {isInlinePropertyEditMode ? (
                                    <TextInput
                                      value={propertySpecsDraft.sqft}
                                      onChangeText={(value) => setPropertySpecsDraft((prev) => ({ ...prev, sqft: value }))}
                                      keyboardType="number-pad"
                                      style={styles.opsPropertyDetailSpecValueInput}
                                    />
                                  ) : (
                                    <Text style={styles.opsPropertyDetailSpecValue}>{sqftLabel}</Text>
                                  )}
                                </View>
                                <View
                                  style={[
                                    styles.opsPropertyDetailSpecCell,
                                    styles.opsPropertyDetailSpecCellLastCol,
                                    styles.opsPropertyDetailSpecCellLastRow,
                                  ]}
                                >
                                  <Text style={styles.opsPropertyDetailSpecLabel}>Year built</Text>
                                  {isInlinePropertyEditMode ? (
                                    <TextInput
                                      value={propertySpecsDraft.yearBuilt}
                                      onChangeText={(value) => setPropertySpecsDraft((prev) => ({ ...prev, yearBuilt: value }))}
                                      keyboardType="number-pad"
                                      maxLength={4}
                                      style={styles.opsPropertyDetailSpecValueInput}
                                    />
                                  ) : (
                                    <Text style={styles.opsPropertyDetailSpecValue}>{yearVal}</Text>
                                  )}
                                </View>
                              </View>
                              <View style={[styles.opsPropertyDetailSpecRow, { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: '#E5E7EB' }]}>
                                <View style={[styles.opsPropertyDetailSpecCell, { flex: 1, borderRightWidth: 0, borderBottomWidth: 0 }]}>
                                  <Text style={styles.opsPropertyDetailSpecLabel}>Property type</Text>
                                  {isInlinePropertyEditMode ? (
                                    <TextInput
                                      value={propertySpecsDraft.propertyType}
                                      onChangeText={(value) => setPropertySpecsDraft((prev) => ({ ...prev, propertyType: value }))}
                                      style={styles.opsPropertyDetailSpecValueInput}
                                    />
                                  ) : (
                                    <Text style={styles.opsPropertyDetailSpecValue} numberOfLines={2}>
                                      {typeVal}
                                    </Text>
                                  )}
                                </View>
                              </View>
                            </View>

                            <Text style={styles.opsPropertyDetailSectionTitle}>At a glance</Text>
                            <View style={styles.opsPropertyDetailHighlightsRow}>
                              <View style={styles.opsPropertyDetailHighlightCard}>
                                <Text style={styles.opsPropertyDetailHighlightLabel}>Market value</Text>
                                <Text style={styles.opsPropertyDetailHighlightValue}>{priceMain}</Text>
                                <Text style={styles.opsPropertyDetailHighlightSub}>RentCast estimate</Text>
                              </View>
                              <View style={styles.opsPropertyDetailHighlightCard}>
                                <Text style={styles.opsPropertyDetailHighlightLabel}>Monthly rent</Text>
                                <Text style={styles.opsPropertyDetailHighlightValue}>{rentMo}</Text>
                                <Text style={styles.opsPropertyDetailHighlightSub}>Gross potential</Text>
                              </View>
                              <View style={styles.opsPropertyDetailHighlightCard}>
                                <Text style={styles.opsPropertyDetailHighlightLabel}>Living area</Text>
                                <Text style={styles.opsPropertyDetailHighlightValue}>
                                  {typeof sqftNum === 'number' && Number.isFinite(sqftNum)
                                    ? `${Math.round(sqftNum).toLocaleString()} sf`
                                    : '—'}
                                </Text>
                                <Text style={styles.opsPropertyDetailHighlightSub}>From records</Text>
                              </View>
                            </View>

                            {selectedProperty.notes ? (
                              <View style={styles.opsPropertyDetailMetaList}>
                                <Text style={styles.opsPropertyDetailSectionTitle}>Notes</Text>
                                <Text style={styles.opsPropertyDetailMetaLine}>{selectedProperty.notes}</Text>
                              </View>
                            ) : null}
                            <View style={{ height: isIPhone ? 14 : 16 }} />
                            </View>
                          </ScrollView>
                          </SafeAreaView>
                        );
                      }}
                    </DetailStack.Screen>
                    </DetailStack.Navigator>
                  </NavigationContainer>
                </NavigationIndependentTree>
              </Modal>
            ) : null}
          </View>
        ) : (
          <View style={{ flex: 1, minHeight: 0, overflow: 'visible' }}>
            <View style={{ flex: 1 }} pointerEvents={selectedRequest ? 'none' : 'auto'}>
              <ScrollView
                style={{ flex: 1 }}
                contentContainerStyle={{ paddingBottom: 16 }}
                showsVerticalScrollIndicator={false}
                refreshControl={
                  Platform.OS === 'ios' ? (
                    <RefreshControl refreshing={isRequestsRefreshing} onRefresh={handleRequestsRefresh} />
                  ) : undefined
                }
              >
              <View style={styles.opsRequestScreen}>
                <ScrollView
                  horizontal
                  showsHorizontalScrollIndicator={false}
                  contentContainerStyle={styles.opsPropertyBubbleRow}
                >
                  {requestFilterBubbles.map((bubble) => {
                    const selected = requestsFilter === bubble;
                    const label =
                      bubble === 'all'
                        ? 'All'
                        : bubble === 'inProgress'
                          ? 'In Progress'
                          : bubble === 'urgent'
                            ? 'Urgent'
                            : bubble === 'pending'
                              ? 'Pending'
                              : 'Completed';
                    return (
                      <Pressable
                        key={bubble}
                        style={[styles.opsPropertyBubble, selected && styles.opsPropertyBubbleActive]}
                        onPress={() => setRequestsFilter(bubble)}
                      >
                        <Text style={[styles.opsPropertyBubbleText, selected && styles.opsPropertyBubbleTextActive]}>
                          {label}
                        </Text>
                      </Pressable>
                    );
                  })}
                </ScrollView>
                {filteredRequests.length === 0 ? (
                  <View style={styles.opsRequestEmpty}>
                    <Ionicons name="clipboard-outline" size={28} color="#94A3B8" />
                    <Text style={styles.opsRequestEmptyTitle}>
                      {requestsFilter === 'inProgress' ? 'All caught up! 🎉' : 'No requests yet'}
                    </Text>
                    <Text style={styles.opsRequestEmptySub}>
                      {requestsFilter === 'inProgress'
                        ? 'Your last job was completed 6 days ago.'
                        : 'Tap + to schedule your first job or maintenance.'}
                    </Text>
                  </View>
                ) : (
                  <View style={styles.opsRequestCards}>
                    {filteredRequests.map((r) => (
                      <Pressable
                        key={r.id}
                        style={({ pressed }) => [styles.opsRequestCardSimple, pressed && { opacity: 0.94 }]}
                        onPress={() => setSelectedRequestId(r.id)}
                      >
                        <View style={styles.rowBetween}>
                          <Text style={styles.opsRequestAddressSimple} numberOfLines={1}>
                            {r.address}
                          </Text>
                          <View
                            style={[
                              styles.opsRequestStatusChip,
                              { backgroundColor: statusMeta[r.status].bg, marginTop: 0 },
                            ]}
                          >
                            <Text style={[styles.opsRequestStatusChipText, { color: statusMeta[r.status].text }]}>
                              {statusMeta[r.status].label}
                            </Text>
                          </View>
                        </View>
                        <Text style={styles.opsRequestTitleSimple}>{r.title}</Text>
                        <Text style={styles.opsRequestMetaSimple}>
                          {r.vendor ? r.vendor : 'No vendor assigned yet'}
                        </Text>
                      </Pressable>
                    ))}
                  </View>
                )}
              </View>
              </ScrollView>
            </View>
            {selectedRequest ? (
              <Modal
                visible={Boolean(selectedRequest)}
                transparent
                animationType="none"
                onRequestClose={closeRequestDetail}
              >
                <NavigationIndependentTree>
                  <NavigationContainer ref={requestNavRef} onReady={() => requestNavRef.navigate('detail')}>
                    <DetailStack.Navigator
                    screenOptions={{
                      headerShown: false,
                      presentation: 'card',
                      gestureEnabled: true,
                      fullScreenGestureEnabled: true,
                      animationMatchesGesture: true,
                      animation: 'default',
                      contentStyle: { backgroundColor: 'transparent' },
                    }}
                  >
                    <DetailStack.Screen name="root">
                      {() => <View style={{ flex: 1, backgroundColor: 'transparent' }} />}
                    </DetailStack.Screen>
                    <DetailStack.Screen
                      name="detail"
                      listeners={{
                        beforeRemove: () => closeRequestDetail(),
                      }}
                    >
                      {() => (
                          <View style={styles.opsRequestFullScreen}>
                          <ScrollView
                            style={styles.opsRequestFullScroll}
                            contentContainerStyle={[
                              styles.opsRequestFlowContent,
                              isIPhone && currentRequestStage !== 'inProgress' && styles.opsRequestFlowContentIPhone,
                              currentRequestStage === 'inProgress' &&
                                (isIPhone
                                  ? styles.opsRequestScrollWithBottomBarIPhone
                                  : styles.opsRequestScrollWithBottomBar),
                            ]}
                            contentInsetAdjustmentBehavior="never"
                            bounces={false}
                            overScrollMode="never"
                            scrollEventThrottle={16}
                            showsVerticalScrollIndicator={false}
                          >
                    <View style={[styles.opsPropertyHeroCard, styles.opsRequestDetailHeroCard]}>
                      {(() => {
                        const thumbFromRequest = String(selectedRequest.thumbnail ?? '').trim();
                        const heroUri = isHttpImageUrl(thumbFromRequest)
                          ? thumbFromRequest
                          : resolvePropertyImageUrl(linkedProperty?.id ?? null, linkedProperty?.imageUrl);
                        return isHttpImageUrl(heroUri) ? (
                          <ImageBackground
                            source={{ uri: heroUri }}
                            style={[styles.opsPropertyHeroImage, styles.opsRequestDetailHeroImage]}
                            imageStyle={[styles.opsPropertyHeroImageInner, styles.opsRequestDetailHeroImageInner]}
                          >
                            <Pressable
                              style={({ pressed }) => [styles.opsRequestHeroBackBtn, pressed && { opacity: 0.78 }]}
                              onPress={closeRequestDetail}
                              accessibilityLabel="Back"
                            >
                              <Ionicons name="arrow-back" size={22} color="#E2E8F0" />
                            </Pressable>
                            <LinearGradient
                              colors={['rgba(0,0,0,0.02)', 'rgba(0,0,0,0.4)', 'rgba(0,0,0,0.88)']}
                              style={styles.opsPropertyHeroGradient}
                            />
                            <View style={styles.opsPropertyHeroOverlay}>
                              <View
                                style={[
                                  styles.opsRequestStageBadge,
                                  currentRequestStage === 'sent'
                                    ? styles.opsRequestStageBadgeSent
                                    : currentRequestStage === 'proposals'
                                      ? styles.opsRequestStageBadgeProposal
                                      : currentRequestStage === 'scheduled'
                                        ? styles.opsRequestStageBadgeScheduled
                                        : currentRequestStage === 'inProgress'
                                          ? styles.opsRequestStageBadgeProgress
                                          : styles.opsRequestStageBadgeDone,
                                ]}
                              >
                                <Text style={styles.opsRequestStageBadgeText}>
                                  {currentRequestStage === 'sent'
                                    ? 'Request Sent'
                                    : currentRequestStage === 'proposals'
                                      ? '2 Proposals Received'
                                      : currentRequestStage === 'scheduled'
                                        ? 'Scheduled'
                                        : currentRequestStage === 'inProgress'
                                          ? 'In Progress'
                                          : 'Completed'}
                                </Text>
                              </View>
                              <Text style={styles.opsPropertyHeroAddress}>{selectedRequest.address}</Text>
                              <Text style={styles.opsPropertyHeroMetaLine}>4-bed • Single Family • Tenant-occupied</Text>
                              <Text style={styles.opsPropertyHeroStatus}>
                                {selectedRequest.title} • Last updated {selectedRequest.updatedAgo}
                              </Text>
                            </View>
                          </ImageBackground>
                        ) : (
                          <View
                            style={[styles.opsPropertyHeroImage, styles.opsRequestDetailHeroImage, { backgroundColor: '#0B1220' }]}
                            accessibilityLabel="No request image"
                          >
                            <Pressable
                              style={({ pressed }) => [styles.opsRequestHeroBackBtn, pressed && { opacity: 0.78 }]}
                              onPress={closeRequestDetail}
                              accessibilityLabel="Back"
                            >
                              <Ionicons name="arrow-back" size={22} color="#E2E8F0" />
                            </Pressable>
                            <LinearGradient
                              colors={['rgba(0,0,0,0.02)', 'rgba(0,0,0,0.4)', 'rgba(0,0,0,0.88)']}
                              style={styles.opsPropertyHeroGradient}
                            />
                            <View style={[styles.opsPropertyHeroOverlay, { alignItems: 'center' }]}>
                              <Ionicons name="image-outline" size={34} color="#CBD5E1" />
                              <Text style={{ color: '#CBD5E1', fontSize: 12, fontWeight: '600', textAlign: 'center', marginTop: 10 }}>
                                You don&apos;t currently have an image for this property
                              </Text>
                              <View style={{ height: 14 }} />
                              <View
                                style={[
                                  styles.opsRequestStageBadge,
                                  currentRequestStage === 'sent'
                                    ? styles.opsRequestStageBadgeSent
                                    : currentRequestStage === 'proposals'
                                      ? styles.opsRequestStageBadgeProposal
                                      : currentRequestStage === 'scheduled'
                                        ? styles.opsRequestStageBadgeScheduled
                                        : currentRequestStage === 'inProgress'
                                          ? styles.opsRequestStageBadgeProgress
                                          : styles.opsRequestStageBadgeDone,
                                ]}
                              >
                                <Text style={styles.opsRequestStageBadgeText}>
                                  {currentRequestStage === 'sent'
                                    ? 'Request Sent'
                                    : currentRequestStage === 'proposals'
                                      ? '2 Proposals Received'
                                      : currentRequestStage === 'scheduled'
                                        ? 'Scheduled'
                                        : currentRequestStage === 'inProgress'
                                          ? 'In Progress'
                                          : 'Completed'}
                                </Text>
                              </View>
                              <Text style={styles.opsPropertyHeroAddress}>{selectedRequest.address}</Text>
                              <Text style={styles.opsPropertyHeroMetaLine}>4-bed • Single Family • Tenant-occupied</Text>
                              <Text style={styles.opsPropertyHeroStatus}>
                                {selectedRequest.title} • Last updated {selectedRequest.updatedAgo}
                              </Text>
                            </View>
                          </View>
                        );
                      })()}
                    </View>

                    <View
                      style={styles.opsRequestStageSwitcher}
                      accessible
                      accessibilityLabel="Request pipeline stages. The highlighted stage is your current job status, updated by the system."
                    >
                      {([
                        ['sent', 'Sent'],
                        ['proposals', 'Proposals'],
                        ['scheduled', 'Scheduled'],
                        ['inProgress', 'In Progress'],
                        ['done', 'Done'],
                      ] as const).map(([id, label]) => (
                        <View
                          key={id}
                          style={[
                            styles.opsRequestStageChip,
                            currentRequestStage === id && styles.opsRequestStageChipActive,
                            currentRequestStage !== id && { opacity: 0.4 },
                          ]}
                        >
                          <Text
                            style={[
                              styles.opsRequestStageChipText,
                              currentRequestStage === id && styles.opsRequestStageChipTextActive,
                            ]}
                          >
                            {label}
                          </Text>
                        </View>
                      ))}
                    </View>

                    {currentRequestStage === 'sent' && (
                      <View style={styles.opsSectionCard}>
                        <Text style={styles.itemSubtext}>Waiting for vendors to respond</Text>
                        <View style={styles.opsRequestInspectionRow}>
                          <Text style={styles.opsRequestInspectionLabel}>
                            Allow vendors to schedule inspection visits
                          </Text>
                          <View style={styles.opsRequestInspectionToggle} />
                        </View>
                        <Text style={styles.opsRequestInspectionHint}>
                          Useful for roofing and other services requiring in-person estimates.
                        </Text>
                      </View>
                    )}

                    {currentRequestStage === 'proposals' && (
                      <View style={styles.opsRequestProposalList}>
                        {[
                          ['Maria Rodriguez', '$2,850', 'May 2', '3 days', 'Can start with crew this week.'],
                          ['Skyline Exteriors', '$3,120', 'May 4', '2 days', 'Includes upgraded underlayment.'],
                        ].map(([vendor, price, start, duration, note]) => (
                          <View key={vendor} style={styles.opsRequestProposalCard}>
                            <Text style={styles.opsRequestProposalVendor}>{vendor}</Text>
                            <Text style={styles.opsRequestProposalRating}>⭐ 4.9 • Licensed + insured</Text>
                            <Text style={styles.opsRequestProposalPrice}>{price}</Text>
                            <Text style={styles.itemSubtext}>
                              Start: {start} • Duration: {duration}
                            </Text>
                            <Text style={styles.itemSubtext}>{note}</Text>
                            <View style={styles.opsRequestDualActions}>
                              <Pressable style={styles.opsRequestActionBtnSecondary}>
                                <Text style={styles.opsRequestActionTextSecondary}>View Full Estimate</Text>
                              </Pressable>
                              <Pressable style={styles.opsRequestActionBtnTeal}>
                                <Text style={styles.opsRequestActionText}>Select & Pay</Text>
                              </Pressable>
                            </View>
                          </View>
                        ))}
                      </View>
                    )}

                    {currentRequestStage === 'scheduled' && (
                      <View style={styles.opsSectionCard}>
                        <Text style={styles.opsSectionTitle}>Agreement / Contract</Text>
                        <Text style={styles.itemSubtext}>Vendor: Maria Rodriguez • Signed Apr 28</Text>
                        <View style={styles.opsRequestDualActions}>
                          <Pressable style={styles.opsRequestActionBtnSecondary}>
                            <Text style={styles.opsRequestActionTextSecondary}>View Contract</Text>
                          </Pressable>
                          <Pressable style={styles.opsRequestActionBtnSecondary}>
                            <Text style={styles.opsRequestActionTextSecondary}>Download</Text>
                          </Pressable>
                        </View>
                        <Text style={styles.itemSubtext}>Start date: May 2 • 9:00 AM</Text>
                      </View>
                    )}

                    {currentRequestStage === 'inProgress' && (
                      <>
                        <View style={styles.opsRequestLiveStatusCard}>
                          <View style={styles.opsRequestLiveHeroRow}>
                            <Animated.View
                              style={[styles.opsRequestLivePulseDot, { transform: [{ scale: livePulse }] }]}
                            />
                            <Text style={styles.opsRequestLiveHeroTitle}>
                              Vendor is on site RIGHT NOW
                            </Text>
                          </View>
                          <Text style={styles.opsRequestLiveSub}>GPS confirmed at 8:57 AM</Text>
                        </View>
                        <View style={styles.opsSectionCard}>
                          <Text style={styles.opsSectionTitle}>Work Updates</Text>
                          <ScrollView
                            horizontal
                            showsHorizontalScrollIndicator={false}
                            contentContainerStyle={styles.opsRequestMediaRow}
                          >
                            {(() => {
                              const thumb0 = String(selectedRequest.thumbnail ?? '').trim();
                              const linkedThumb = resolvePropertyImageUrl(linkedProperty?.id ?? null);
                              return [0, 1, 2].map((idx) => {
                              const uri = idx === 0 ? thumb0 : linkedThumb;
                              return (
                                <Pressable key={`work-photo-${idx}`} style={styles.opsRequestMediaThumbWrap}>
                                  {isHttpImageUrl(uri) ? (
                                    <Image source={{ uri }} style={styles.opsRequestMediaThumb} />
                                  ) : (
                                    <View
                                      style={[
                                        styles.opsRequestMediaThumb,
                                        { alignItems: 'center', justifyContent: 'center', backgroundColor: '#0F172A' },
                                      ]}
                                    >
                                      <Ionicons name="image-outline" size={20} color="#CBD5E1" />
                                    </View>
                                  )}
                                  <Text style={styles.opsRequestMediaStamp}>
                                    {idx === 0 ? '8:59 AM' : idx === 1 ? '9:12 AM' : '9:28 AM'}
                                  </Text>
                                </Pressable>
                              );
                            });
                            })()}
                          </ScrollView>
                          <Text style={styles.itemSubtext}>
                            Vendor update: Found damaged underlayment near back patio and replacing section today.
                          </Text>
                          <Pressable style={styles.opsRequestActionBtnSecondary}>
                            <Text style={styles.opsRequestActionTextSecondary}>Message Vendor</Text>
                          </Pressable>
                        </View>
                      </>
                    )}

                    {currentRequestStage === 'done' && (
                      <>
                        <View style={styles.opsSectionCard}>
                          <Text style={styles.itemSubtext}>Finished on May 6, 2026</Text>
                          <Text style={styles.opsSectionTitle}>Final Invoice</Text>
                          <View style={styles.opsRequestDualActions}>
                            <Pressable style={styles.opsRequestActionBtnSecondary}>
                              <Text style={styles.opsRequestActionTextSecondary}>View Invoice</Text>
                            </Pressable>
                            <Pressable style={styles.opsRequestActionBtnSecondary}>
                              <Text style={styles.opsRequestActionTextSecondary}>Download</Text>
                            </Pressable>
                          </View>
                        </View>
                        <View style={styles.opsSectionCard}>
                          <Text style={styles.opsSectionTitle}>How was the vendor?</Text>
                          <Text style={styles.opsRequestRatingStars}>★★★★☆</Text>
                          <Pressable>
                            <Text style={styles.linkText}>View full history + photos</Text>
                          </Pressable>
                        </View>
                      </>
                    )}

                    {currentRequestStage === 'proposals' &&
                      selectedRequest.title.toLowerCase().includes('roof') && (
                      <View style={[styles.opsSectionCard, styles.opsRequestEstimateCard]}>
                        <Text style={styles.opsRequestEstimateHeader}>Inspection Required</Text>
                        <Text style={styles.itemSubtext}>
                          Crew can perform a same-week on-site estimate before finalizing.
                        </Text>
                        <Pressable style={styles.opsRequestActionBtn}>
                          <Text style={styles.opsRequestActionText}>Request Day Crew Estimate</Text>
                        </Pressable>
                      </View>
                    )}
                    {currentRequestStage !== 'inProgress' && (
                      <View style={{ height: isIPhone ? 14 : 16 }} />
                    )}
                          </ScrollView>

                          {currentRequestStage === 'inProgress' && (
                            <View style={styles.opsRequestBottomBar}>
                              <Pressable style={styles.opsRequestBottomBtn}>
                                <Text style={styles.opsRequestBottomBtnText}>Message Vendor</Text>
                              </Pressable>
                              <Pressable style={styles.opsRequestBottomBtnSecondary}>
                                <Text style={styles.opsRequestBottomBtnTextSecondary}>View History</Text>
                              </Pressable>
                            </View>
                          )}
                          </View>
                      )}
                    </DetailStack.Screen>
                    </DetailStack.Navigator>
                  </NavigationContainer>
                </NavigationIndependentTree>
              </Modal>
            ) : null}
          </View>
        )}
        </View>
      </Animated.View>
      {showPropertyRequestQuestionnaire ? (
        <SafeAreaView
          style={styles.opsQuestionnaireOverlay}
          edges={['bottom', 'left', 'right']}
        >
          <KeyboardAvoidingView
            style={styles.opsQuestionnaireCard}
            behavior={Platform.OS === 'ios' ? 'padding' : undefined}
          >
            <View style={[styles.opsQuestionnaireHeaderRow, { paddingTop: Math.max(insets.top, 12) }]}>
              <Pressable
                style={styles.opsQuestionnaireBackBtn}
                onPress={() => {
                  if (propertyRequestStep > 1) setPropertyRequestStep((s) => s - 1);
                  else {
                    setShowPropertyRequestQuestionnaire(false);
                    setQuestionnairePropertyId(null);
                  }
                }}
                accessibilityRole="button"
                accessibilityLabel={propertyRequestStep > 1 ? 'Previous step' : 'Close questionnaire'}
              >
                <Ionicons name="arrow-back" size={21} color="#0F172A" />
              </Pressable>
              <Pressable
                style={[
                  styles.opsQuestionnaireNextBtn,
                  ((propertyRequestStep === 1 && !propertyRequestScope.trim()) ||
                    (propertyRequestStep === 2 && !isAvailabilityValid) ||
                    (propertyRequestStep === 4 && !isEstimateStepValid) ||
                    (propertyRequestStep === 5 && !isAccessStepValid)) &&
                    styles.opsQuestionnaireNextBtnDisabled,
                ]}
                disabled={
                  (propertyRequestStep === 1 && !propertyRequestScope.trim()) ||
                  (propertyRequestStep === 2 && !isAvailabilityValid) ||
                  (propertyRequestStep === 4 && !isEstimateStepValid) ||
                  (propertyRequestStep === 5 && !isAccessStepValid)
                }
                onPress={() => {
                  const summaryStep = questionnaireTotalSteps;
                  if (propertyRequestStep < summaryStep) {
                    setPropertyRequestStep((s) => s + 1);
                    return;
                  }
                  const p = questionnaireProperty;
                  if (!p) return;
                  const newRequest: RequestItem = {
                    id: `rq-${Date.now()}`,
                    address: p.address,
                    title: propertyRequestJobType || 'Custom Job',
                    category: propertyUseCaseLabel[p.useCases[0] || 'other'] || 'Other',
                    status: 'pending',
                    vendor: null,
                    createdAt: 'Now',
                    updatedAgo: 'Updated just now',
                    thumbnail: questionnairePropertyImage,
                  };
                  setRequests((prev) => [newRequest, ...prev]);
                  setShowPropertyRequestQuestionnaire(false);
                  setQuestionnairePropertyId(null);
                  setPropertyRequestStep(1);
                  setOperationsSubTab('requests');
                  setSelectedRequestId(newRequest.id);
                }}
              >
                <Text style={styles.opsQuestionnaireNextBtnText}>
                  {propertyRequestStep === questionnaireTotalSteps ? 'Submit Request' : 'Next'}
                </Text>
              </Pressable>
            </View>

            <ScrollView
              style={styles.opsQuestionnaireScrollArea}
              contentContainerStyle={styles.opsQuestionnaireContent}
              keyboardShouldPersistTaps="handled"
              showsVerticalScrollIndicator={false}
            >
              {propertyRequestStep === 1 && (
                <>
                  <Text style={styles.opsQuestionnaireSectionTitle}>What should vendors quote?</Text>
                  <Text style={styles.opsQuestionnaireSectionSubheading}>
                    Confirm the job and provide scope details before continuing.
                  </Text>
                  <Text style={styles.opsQuestionnaireLabel}>Job Type</Text>
                  <TextInput
                    value={propertyRequestJobType}
                    onChangeText={setPropertyRequestJobType}
                    placeholder="Paint Interior / Exterior"
                    placeholderTextColor="#94A3B8"
                    style={[
                      styles.opsQuestionnaireInput,
                      !propertyRequestJobTypeIsCustom && { backgroundColor: '#F8FAFC', color: '#475569' },
                    ]}
                    editable={propertyRequestJobTypeIsCustom}
                    selectTextOnFocus={propertyRequestJobTypeIsCustom}
                  />
                  <Text style={styles.opsQuestionnaireLabel}>
                    Describe the scope with as many details as possible
                  </Text>
                  <TextInput
                    value={propertyRequestScope}
                    onChangeText={setPropertyRequestScope}
                    placeholder="Describe rooms, constraints, material preferences, and questions."
                    placeholderTextColor="#94A3B8"
                    style={[styles.opsQuestionnaireInput, styles.opsQuestionnaireMultilineInput]}
                    multiline
                  />
                  <Pressable
                    style={({ pressed }) => [styles.opsQuestionnaireUploadCard, pressed && { opacity: 0.86 }]}
                    onPress={() => setPropertyRequestPhotosCount((x) => x + 1)}
                  >
                    <Ionicons name="camera-outline" size={20} color="#475569" />
                    <View style={{ flex: 1 }}>
                      <Text style={styles.opsQuestionnaireUploadTitle}>Upload photos (optional)</Text>
                      <Text style={styles.opsQuestionnaireUploadSub}>
                        Photos are extremely helpful for vendors ({propertyRequestPhotosCount} added)
                      </Text>
                    </View>
                  </Pressable>
                </>
              )}

              {propertyRequestStep === 2 && (
                <>
                  <Text style={styles.opsQuestionnaireSectionTitle}>Availability & Timeline</Text>
                  <Text style={styles.opsQuestionnaireSectionSubheading}>
                    Select the date range when this project can be scheduled.
                  </Text>
                  <View style={styles.opsQuestionnaireCalendarWrap}>
                    <Calendar
                      markingType="period"
                      markedDates={availabilityMarkedDates}
                      minDate={todayISO}
                      onDayPress={(day) => handleRangePick(day, 'availability')}
                      theme={calendarTheme}
                    />
                  </View>
                </>
              )}

              {propertyRequestStep === 3 && (
                <>
                  <Text style={styles.opsQuestionnaireSectionTitle}>Time Preference</Text>
                  <Text style={styles.opsQuestionnaireSectionSubheading}>
                    Choose the preferred time windows. Some services may require an on-site estimate first.
                    If required, you&apos;ll get a notification. Letting vendors schedule a free estimate
                    usually gets faster, more accurate quotes.
                  </Text>
                  <Text style={styles.opsQuestionnaireLabel}>Time preference</Text>
                  <View style={styles.opsQuestionnaireChipWrap}>
                    {[
                      ['flexible', 'Flexible / Any time'],
                      ['morning', 'Morning (8am-12pm)'],
                      ['afternoon', 'Afternoon (12pm-5pm)'],
                      ['evening', 'Evening (5pm-8pm)'],
                      ['custom', 'Custom time window'],
                    ].map(([slotId, slotLabel]) => {
                      const selected = preferredTimeSlots.includes(slotId);
                      return (
                        <Pressable
                          key={slotId}
                          onPress={() => {
                            Haptics.selectionAsync();
                            setPreferredTimeSlots((prev) => {
                              if (slotId === 'flexible') return ['flexible'];
                              const base = prev.filter((v) => v !== 'flexible');
                              return base.includes(slotId)
                                ? base.filter((v) => v !== slotId)
                                : [...base, slotId];
                            });
                          }}
                          style={[styles.opsQuestionnaireChip, selected && styles.opsQuestionnaireChipActive]}
                        >
                          <Text
                            style={[
                              styles.opsQuestionnaireChipText,
                              selected && styles.opsQuestionnaireChipTextActive,
                            ]}
                          >
                            {slotLabel}
                          </Text>
                        </Pressable>
                      );
                    })}
                  </View>
                  {preferredTimeSlots.includes('custom') && (
                    <View style={styles.opsQuestionnaireTimeRow}>
                      <Pressable
                        style={[styles.opsQuestionnaireInput, styles.opsQuestionnaireTimeInput]}
                        onPress={() => openTimePicker('start')}
                      >
                        <Text style={{ color: '#0F172A', fontSize: 15 }}>
                          {`Start: ${format12Hour(customTimeStart)}`}
                        </Text>
                      </Pressable>
                      <Pressable
                        style={[styles.opsQuestionnaireInput, styles.opsQuestionnaireTimeInput]}
                        onPress={() => openTimePicker('end')}
                      >
                        <Text style={{ color: '#0F172A', fontSize: 15 }}>
                          {`End: ${format12Hour(customTimeEnd)}`}
                        </Text>
                      </Pressable>
                    </View>
                  )}
                </>
              )}

              {propertyRequestStep === 4 && (
                <>
                  <Text style={styles.opsQuestionnaireSectionTitle}>Estimate Preferences</Text>
                  <Text style={styles.opsQuestionnaireSectionSubheading}>
                    You can allow vendors to book a free on-site estimate for more accurate pricing. Some
                    projects might require an on-site visit before vendors can provide final pricing.
                  </Text>
                  <View style={{ marginTop: 4 }}>
                    <View style={styles.opsQuestionnaireSwitchRow}>
                      <Text style={styles.opsQuestionnaireSwitchLabel}>
                        Allow vendors to schedule a free on-site estimate?
                      </Text>
                      <Switch
                        value={allowOnSiteVisit}
                        onValueChange={(value) => {
                          Haptics.selectionAsync();
                          setAllowOnSiteVisit(value);
                        }}
                        trackColor={{ false: '#CBD5E1', true: '#60A5FA' }}
                        thumbColor={allowOnSiteVisit ? '#007AFF' : '#FFFFFF'}
                      />
                    </View>
                    {requiresOnSiteVisitStep && (
                      <Text style={styles.opsQuestionnaireHintText}>
                        This service often needs an estimate visit for accurate pricing.
                      </Text>
                    )}
                  </View>
                  {allowOnSiteVisit && (
                    <>
                      <View style={{ marginTop: 16 }}>
                        <View style={styles.opsQuestionnaireSwitchRow}>
                          <Text style={styles.opsQuestionnaireSwitchLabel}>
                            Can vendors do estimates when you&apos;re not present?
                          </Text>
                          <Switch
                            value={allowEstimateWithoutPresence}
                            onValueChange={(value) => {
                              Haptics.selectionAsync();
                              setAllowEstimateWithoutPresence(value);
                              if (!value) setAccessInstructions('');
                            }}
                            trackColor={{ false: '#CBD5E1', true: '#60A5FA' }}
                            thumbColor={allowEstimateWithoutPresence ? '#007AFF' : '#FFFFFF'}
                          />
                        </View>
                      </View>
                      <View style={{ marginTop: 14 }}>
                        <Text style={styles.opsQuestionnaireLabel}>Estimate visit date range</Text>
                        <View style={styles.opsQuestionnaireCalendarWrap}>
                          <Calendar
                            markingType="period"
                            markedDates={estimateMarkedDates}
                            minDate={todayISO}
                            onDayPress={(day) => handleRangePick(day, 'estimate')}
                            theme={calendarTheme}
                          />
                        </View>
                      </View>
                      <View style={{ marginTop: 12 }}>
                        <Text style={styles.opsQuestionnaireLabel}>Estimate time window</Text>
                        <View style={styles.opsQuestionnaireTimeRow}>
                          <Pressable
                            style={[styles.opsQuestionnaireInput, styles.opsQuestionnaireTimeInput]}
                            onPress={() => openTimePicker('estimateStart')}
                          >
                            <Text style={{ color: '#0F172A', fontSize: 15 }}>
                              {`Start: ${format12Hour(estimateVisitTimeStart)}`}
                            </Text>
                          </Pressable>
                          <Pressable
                            style={[styles.opsQuestionnaireInput, styles.opsQuestionnaireTimeInput]}
                            onPress={() => openTimePicker('estimateEnd')}
                          >
                            <Text style={{ color: '#0F172A', fontSize: 15 }}>
                              {`End: ${format12Hour(estimateVisitTimeEnd)}`}
                            </Text>
                          </Pressable>
                        </View>
                      </View>
                    </>
                  )}
                </>
              )}

              {propertyRequestStep === 5 && (
                <>
                  <Text style={styles.opsQuestionnaireSectionTitle}>Property Access</Text>
                  <Text style={styles.opsQuestionnaireSectionSubheading}>
                    Share access details only when estimate visits are allowed.
                  </Text>
                  <View style={{ marginTop: 6 }}>
                    <Text style={styles.opsQuestionnaireLabel}>Is the property occupied?</Text>
                    <View style={[styles.opsQuestionnaireChipWrap, { marginTop: 10 }]}>
                      {[
                        ['furnishedNonOccupied', 'Furnished | Non-Occupied'],
                        ['furnishedOccupied', 'Furnished | Occupied'],
                        ['fullyEmpty', 'Fully Empty'],
                      ].map(([id, label]) => {
                        const selected = propertyOccupancy === id;
                        return (
                          <Pressable
                            key={id}
                            onPress={() => {
                              Haptics.selectionAsync();
                              setPropertyOccupancy(
                                id as 'furnishedNonOccupied' | 'furnishedOccupied' | 'fullyEmpty',
                              );
                            }}
                            style={[styles.opsQuestionnaireChip, selected && styles.opsQuestionnaireChipActive]}
                          >
                            <Text
                              style={[
                                styles.opsQuestionnaireChipText,
                                selected && styles.opsQuestionnaireChipTextActive,
                              ]}
                            >
                              {label}
                            </Text>
                          </Pressable>
                        );
                      })}
                    </View>
                  </View>
                  {allowOnSiteVisit ? (
                    <>
                      {allowEstimateWithoutPresence && (
                        <View style={{ marginTop: 12 }}>
                          <TextInput
                            value={accessInstructions}
                            onChangeText={setAccessInstructions}
                            placeholder="Any keyboxes, smart locks, gate codes, or access instructions vendors should know?"
                            placeholderTextColor="#94A3B8"
                            style={[styles.opsQuestionnaireInput, styles.opsQuestionnaireMultilineInput]}
                            multiline
                          />
                        </View>
                      )}
                    </>
                  ) : (
                    <Text style={styles.opsQuestionnaireHintText}>
                      Enable on-site estimates in the previous step if you want to share unattended access details.
                    </Text>
                  )}
                </>
              )}

              {propertyRequestStep === questionnaireTotalSteps && (
                <>
                  <Text style={styles.opsQuestionnaireSectionTitle}>Review & Submit</Text>
                  <Text style={styles.opsQuestionnaireSectionSubheading}>
                    Confirm details before creating the request.
                  </Text>
                  <View style={styles.opsQuestionnaireSummaryCard}>
                    <Text style={styles.opsQuestionnaireSummaryLabel}>Job scope</Text>
                    <Text style={styles.opsQuestionnaireSummaryValue} numberOfLines={3}>
                      {propertyRequestScope || 'No scope entered'}
                    </Text>
                    <Text style={styles.opsQuestionnaireSummaryLabel}>Availability</Text>
                    <Text style={styles.opsQuestionnaireSummaryValue}>
                      {availabilityStart} to {availabilityEnd}
                    </Text>
                    <Text style={styles.opsQuestionnaireSummaryValue}>
                      {preferredTimeSlots.includes('custom')
                        ? `${preferredTimeSlots.join(', ')} (${customTimeStart}-${customTimeEnd})`
                        : preferredTimeSlots.join(', ')}
                    </Text>
                    <Text style={styles.opsQuestionnaireSummaryLabel}>On-site visit</Text>
                    <Text style={styles.opsQuestionnaireSummaryValue}>
                      {allowOnSiteVisit
                        ? 'Allowed'
                        : requiresOnSiteVisitStep
                          ? 'May still be required for final quote (you will be notified)'
                          : 'Not requested'}
                    </Text>
                    {allowOnSiteVisit && (
                      <Text style={styles.opsQuestionnaireSummaryValue}>
                        {`Estimate window: ${estimateVisitStart || '-'} to ${estimateVisitEnd || '-'} (${format12Hour(estimateVisitTimeStart)}-${format12Hour(estimateVisitTimeEnd)})`}
                      </Text>
                    )}
                    <Text style={styles.opsQuestionnaireSummaryLabel}>Property access</Text>
                    <Text style={styles.opsQuestionnaireSummaryValue}>
                      {propertyOccupancy === 'furnishedNonOccupied'
                        ? 'Furnished | Non-Occupied'
                        : propertyOccupancy === 'furnishedOccupied'
                          ? 'Furnished | Occupied'
                          : 'Fully Empty'}
                    </Text>
                    <Text style={styles.opsQuestionnaireSummaryValue}>
                      {allowEstimateWithoutPresence
                        ? 'Vendors may estimate without me present'
                        : 'Vendors should estimate when I am present'}
                    </Text>
                    {!!accessInstructions.trim() && (
                      <Text style={styles.opsQuestionnaireSummaryValue}>{accessInstructions}</Text>
                    )}
                    <Text style={styles.opsQuestionnaireSummaryLabel}>Photos</Text>
                    <Text style={styles.opsQuestionnaireSummaryValue}>
                      {propertyRequestPhotosCount} photo(s) attached
                    </Text>
                  </View>
                  <Pressable
                    style={({ pressed }) => [styles.opsQuestionnaireUploadCard, pressed && { opacity: 0.86 }]}
                    onPress={() => setPropertyRequestPhotosCount((x) => x + 1)}
                  >
                    <Ionicons name="camera-outline" size={20} color="#475569" />
                    <View style={{ flex: 1 }}>
                      <Text style={styles.opsQuestionnaireUploadTitle}>Add photos (optional)</Text>
                      <Text style={styles.opsQuestionnaireUploadSub}>
                        Tap to simulate upload ({propertyRequestPhotosCount} added)
                      </Text>
                    </View>
                  </Pressable>
                </>
              )}
            </ScrollView>
            <Modal
              visible={timePickerVisible}
              transparent
              animationType="fade"
              onRequestClose={() => setTimePickerVisible(false)}
            >
              <View style={styles.opsFlowOverlay}>
                <View style={[styles.opsFlowSheet, { maxHeight: undefined }]}>
                  <View style={styles.opsFlowHeader}>
                    <Pressable
                      style={({ pressed }) => [styles.opsFlowBackBtn, pressed && { opacity: 0.7 }]}
                      onPress={() => setTimePickerVisible(false)}
                    >
                      <Text style={styles.opsFlowCancelText}>Cancel</Text>
                    </Pressable>
                    <Text style={styles.opsFlowTitle}>Select time</Text>
                    <Pressable
                      style={({ pressed }) => [styles.opsFlowBackBtn, pressed && { opacity: 0.7 }]}
                      onPress={() => {
                        const next = format24Hour(timePickerDraft);
                        if (activeTimeField === 'start') setCustomTimeStart(next);
                        else if (activeTimeField === 'end') setCustomTimeEnd(next);
                        else if (activeTimeField === 'estimateStart') setEstimateVisitTimeStart(next);
                        else setEstimateVisitTimeEnd(next);
                        setTimePickerVisible(false);
                      }}
                    >
                      <Text style={[styles.opsFlowCancelText, { color: '#1D4ED8', fontWeight: '700' }]}>Done</Text>
                    </Pressable>
                  </View>
                  <View
                    style={{
                      backgroundColor: '#FFFFFF',
                      paddingVertical: 6,
                      minHeight: Platform.OS === 'ios' ? 240 : 120,
                      justifyContent: 'center',
                    }}
                  >
                    <DateTimePicker
                      value={timePickerDraft}
                      mode="time"
                      display={Platform.OS === 'ios' ? 'spinner' : 'default'}
                      {...(Platform.OS === 'ios'
                        ? {
                            textColor: '#0F172A',
                            themeVariant: 'light' as const,
                            style: { height: 216, width: '100%' },
                          }
                        : {})}
                      onValueChange={(_, date) => {
                        if (date) setTimePickerDraft(date);
                      }}
                      onDismiss={() => setTimePickerVisible(false)}
                      onNeutralButtonPress={() => setTimePickerVisible(false)}
                    />
                  </View>
                </View>
              </View>
            </Modal>
          </KeyboardAvoidingView>
        </SafeAreaView>
      ) : null}
      <Modal
        visible={showCreateRequestFlow}
        transparent
        animationType="fade"
        onRequestClose={closeCreateRequestFlow}
      >
        <View style={styles.opsFlowOverlay}>
          <View style={styles.opsFlowSheet}>
            <View style={styles.opsFlowHeader}>
              <Pressable
                style={({ pressed }) => [styles.opsFlowBackBtn, pressed && { opacity: 0.75 }]}
                onPress={() => {
                  if (createRequestStep > 1) setCreateRequestStep((s) => s - 1);
                  else closeCreateRequestFlow();
                }}
              >
                <Ionicons name="arrow-back" size={20} color="#0F172A" />
              </Pressable>
              <Text style={styles.opsFlowTitle}>New Request</Text>
              <Text style={styles.opsFlowStep}>Step {createRequestStep} of 4</Text>
            </View>
            <ScrollView contentContainerStyle={styles.opsFlowContent}>
              {createRequestStep === 1 && (
                <>
                  <Text style={styles.opsFlowPrompt}>Choose a Property</Text>
                  <Pressable
                    style={({ pressed }) => [styles.opsFlowUseCaseChip, pressed && { opacity: 0.85 }]}
                    onPress={openCreatePropertyFlow}
                  >
                    <Text style={styles.opsFlowUseCaseLabel}>+ Add New Property</Text>
                  </Pressable>
                  <View style={styles.opsPropertyGrid}>
                    {operationsProperties.slice(0, 3).map((p, idx) => (
                      <Pressable
                        key={p.id}
                        style={({ pressed }) => [
                          styles.opsPropertyCard,
                          requestPropertyId === p.id && styles.opsFlowUseCaseChipActive,
                          pressed && { opacity: 0.92 },
                        ]}
                        onPress={() => {
                          setRequestPropertyId(p.id);
                          setCreateRequestStep(2);
                        }}
                      >
                        <View style={styles.opsPropertyCardInner}>
                          <View style={styles.opsPropertyThumb}>
                            {(() => {
                              const uri = resolvePropertyImageUrl(p.id, p.imageUrl);
                              return isHttpImageUrl(uri) ? (
                                <Image source={{ uri }} style={styles.opsPropertyThumbImage} />
                              ) : (
                                <View
                                  style={{
                                    flex: 1,
                                    width: '100%',
                                    alignItems: 'center',
                                    justifyContent: 'center',
                                    gap: 4,
                                    paddingHorizontal: 8,
                                  }}
                                >
                                  <Ionicons name="image-outline" size={22} color="#94A3B8" />
                                  <Text style={{ color: '#94A3B8', fontSize: 10, fontWeight: '600', textAlign: 'center' }}>
                                    You don&apos;t currently have an image for this property
                                  </Text>
                                </View>
                              );
                            })()}
                          </View>
                          <View style={styles.opsPropertyCardContent}>
                            <Text style={styles.opsPropertyCardName}>{p.name}</Text>
                            <Text style={styles.opsPropertyCardAddress} numberOfLines={2}>
                              {p.address}
                            </Text>
                            <Text style={styles.opsPropertyUseCaseTag}>
                              {propertyUseCaseLabel[p.useCases[0] || 'other']}
                            </Text>
                          </View>
                        </View>
                      </Pressable>
                    ))}
                  </View>
                </>
              )}
              {createRequestStep === 2 && (
                <>
                  <Text style={styles.opsFlowPrompt}>What&apos;s the job?</Text>
                  <Text style={styles.itemSubtext}>{selectedRequestProperty?.address || 'No property selected'}</Text>
                  <View style={styles.opsQuickActionsGrid}>
                    {requestQuickActions.map((action) => (
                      <Pressable
                        key={action}
                        style={({ pressed }) => [
                          styles.opsQuickActionBtn,
                          requestQuickAction === action && styles.opsFlowUseCaseChipActive,
                          pressed && { opacity: 0.86 },
                        ]}
                        onPress={() => {
                          setRequestQuickAction(action);
                          setRequestTitleDraft(action);
                        }}
                      >
                        <Text style={styles.opsQuickActionText}>{action}</Text>
                      </Pressable>
                    ))}
                  </View>
                  <TextInput
                    style={styles.opsFlowInput}
                    placeholder="Job title or description"
                    placeholderTextColor="#94A3B8"
                    value={requestTitleDraft}
                    onChangeText={setRequestTitleDraft}
                  />
                  <TextInput
                    style={styles.opsFlowInput}
                    placeholder="Due by"
                    placeholderTextColor="#94A3B8"
                    value={requestDueBy}
                    onChangeText={setRequestDueBy}
                  />
                </>
              )}
              {createRequestStep === 3 && (
                <>
                  <Text style={styles.opsFlowPrompt}>Add Details & Photos</Text>
                  <Pressable style={styles.opsFlowMediaPicker}>
                    <Ionicons name="camera-outline" size={18} color="#64748B" />
                    <Text style={styles.opsFlowMediaPickerTitle}>Upload photos (camera or gallery)</Text>
                  </Pressable>
                  <TextInput
                    style={[styles.opsFlowInput, styles.opsFlowNotes]}
                    placeholder="Quick notes (optional)"
                    placeholderTextColor="#94A3B8"
                    value={requestNotes}
                    onChangeText={setRequestNotes}
                    multiline
                  />
                  <Pressable
                    style={({ pressed }) => [styles.opsFlowCancelBtn, pressed && { opacity: 0.85 }]}
                    onPress={() => setCreateRequestStep(4)}
                  >
                    <Text style={styles.opsFlowCancelText}>Skip for now</Text>
                  </Pressable>
                </>
              )}
              {createRequestStep === 4 && (
                <>
                  <Text style={styles.opsFlowPrompt}>Review & Submit</Text>
                  <View style={styles.opsSectionCard}>
                    <Text style={styles.itemTitle}>{selectedRequestProperty?.name || 'Property'}</Text>
                    <Text style={styles.itemSubtext}>{selectedRequestProperty?.address || 'Address not set'}</Text>
                    <Text style={styles.itemSubtext}>Job: {requestTitleDraft || requestQuickAction || 'Custom Job'}</Text>
                    <Text style={styles.itemSubtext}>Due by: {requestDueBy || 'ASAP'}</Text>
                    <Text style={styles.itemSubtext}>Photos: 0 uploaded (UI concept)</Text>
                    <Text style={styles.itemSubtext}>Estimated cost range: Coming soon</Text>
                  </View>
                  <Pressable
                    style={styles.opsRequestActionBtn}
                    onPress={() => {
                      const p = selectedRequestProperty || operationsProperties[0];
                      const newRequest: RequestItem = {
                        id: `rq-${Date.now()}`,
                        address: p?.address || 'Address not set',
                        title: requestTitleDraft || requestQuickAction || 'Custom Job',
                        category: propertyUseCaseLabel[p?.useCases?.[0] || 'other'] || 'Other',
                        status: 'pending',
                        vendor: null,
                        createdAt: 'Now',
                        updatedAgo: 'Updated just now',
                        thumbnail: resolvePropertyImageUrl(p?.id ?? null, p?.imageUrl),
                      };
                      setRequests((prev) => [newRequest, ...prev]);
                      closeCreateRequestFlow();
                      setSelectedRequestId(newRequest.id);
                    }}
                  >
                    <Text style={styles.opsRequestActionText}>Submit Request to Network</Text>
                  </Pressable>
                  <Text style={styles.opsFlowSub}>
                    We&apos;ll auto-match the best available vendor in your area.
                  </Text>
                </>
              )}
            </ScrollView>
            <View style={styles.opsFlowFooter}>
              <Pressable
                style={({ pressed }) => [styles.opsFlowCancelBtn, pressed && { opacity: 0.8 }]}
                onPress={closeCreateRequestFlow}
              >
                <Text style={styles.opsFlowCancelText}>Cancel</Text>
              </Pressable>
              <Pressable
                style={({ pressed }) => [
                  styles.opsFlowNextBtn,
                  pressed && { opacity: 0.85 },
                  createRequestStep === 4 && { opacity: 0.45 },
                ]}
                disabled={createRequestStep === 4}
                onPress={() => setCreateRequestStep((s) => Math.min(4, s + 1))}
              >
                <Text style={styles.opsFlowNextText}>Continue</Text>
              </Pressable>
            </View>
          </View>
        </View>
      </Modal>
    </>
  );
}
