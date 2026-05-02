import { Ionicons } from '@expo/vector-icons';
import {
  Animated,
  Easing,
  Image,
  InputAccessoryView,
  Keyboard,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { useEffect, useRef, useState } from 'react';
import type { ComponentType, Dispatch, ReactNode, SetStateAction } from 'react';
import LoadingSvg from '../../../assets/Loading.svg';
import FullLogoNameOnly from '../../../assets/fulllogonameonly.svg';

type AuthScreen =
  | 'landing'
  | 'signin'
  | 'signup'
  | 'signupCredentials'
  | 'signupCode'
  | 'signupUsername'
  | 'onboarding'
  | 'app';
type Specialization =
  | ''
  | 'Real Estate Agent / Broker'
  | 'Property Manager'
  | 'Investor / Wholesaler'
  | 'Landlord / Property Owner'
  | 'Vendor / Contractor'
  | 'Lender / Title / Insurance'
  | 'Other';

type AppButtonProps = {
  title: string;
  variant?: 'primary' | 'secondary';
  onPress?: () => void;
  disabled?: boolean;
  fullWidth?: boolean;
  tone?: 'default' | 'auth';
  size?: 'default' | 'compact';
};

type AuthFlowProps = {
  screen: AuthScreen;
  styles: Record<string, any>;
  appLogo: any;
  signInEmail: string;
  setSignInEmail: (value: string) => void;
  signInPassword: string;
  setSignInPassword: (value: string) => void;
  step: number;
  totalSteps: number;
  isFinalStep: boolean;
  fullName: string;
  firstName: string;
  setFirstName: (value: string) => void;
  lastName: string;
  setLastName: (value: string) => void;
  companyEmail: string;
  setCompanyEmail: (value: string) => void;
  createPassword: string;
  setCreatePassword: (value: string) => void;
  confirmPassword: string;
  setConfirmPassword: (value: string) => void;
  username: string;
  setUsername: (value: string) => void;
  verificationCode: string;
  setVerificationCode: (value: string) => void;
  specialization: Specialization;
  setSpecialization: (value: Specialization) => void;
  operatingMarkets: string[];
  setOperatingMarkets: Dispatch<SetStateAction<string[]>>;
  customMarketInput: string;
  setCustomMarketInput: (value: string) => void;
  mainGoals: string[];
  setMainGoals: Dispatch<SetStateAction<string[]>>;
  authLoading: boolean;
  authFullscreenLoading: boolean;
  authError: string;
  onSignIn: () => void;
  onSignUpNameContinue: () => void;
  onSignUpCreate: () => void;
  onVerifyCode: () => void;
  onResendVerificationCode: () => void;
  checkUsernameAvailability: (value: string) => Promise<boolean>;
  onSubmitUsername: () => void;
  nameContinueDisabled: boolean;
  signUpSubmitDisabled: boolean;
  verifyCodeDisabled: boolean;
  usernameSubmitDisabled: boolean;
  onOnboardingNext: () => void;
  onboardingNextDisabled: boolean;
  setStep: Dispatch<SetStateAction<number>>;
  setScreen: Dispatch<SetStateAction<AuthScreen>>;
  onboardingContentOpacity: Animated.Value;
  onboardingContentTranslateX: Animated.Value;
  onboardingProgressFill: Animated.Value;
  playfairLoaded: boolean;
  AppButton: ComponentType<AppButtonProps>;
};

function AnimatedEntrance({
  children,
  style,
}: {
  children: ReactNode;
  style?: any;
}) {
  const fade = useRef(new Animated.Value(0)).current;
  const rise = useRef(new Animated.Value(14)).current;

  useEffect(() => {
    Animated.parallel([
      Animated.timing(fade, {
        toValue: 1,
        duration: 360,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: true,
      }),
      Animated.timing(rise, {
        toValue: 0,
        duration: 360,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: true,
      }),
    ]).start();
  }, [fade, rise]);

  return (
    <Animated.View style={[{ opacity: fade, transform: [{ translateY: rise }] }, style]}>
      {children}
    </Animated.View>
  );
}

export function AuthFlow({
  screen,
  styles,
  appLogo,
  signInEmail,
  setSignInEmail,
  signInPassword,
  setSignInPassword,
  step,
  totalSteps,
  isFinalStep,
  fullName,
  firstName,
  setFirstName,
  lastName,
  setLastName,
  companyEmail,
  setCompanyEmail,
  createPassword,
  setCreatePassword,
  confirmPassword,
  setConfirmPassword,
  username,
  setUsername,
  verificationCode,
  setVerificationCode,
  specialization,
  setSpecialization,
  operatingMarkets,
  setOperatingMarkets,
  customMarketInput,
  setCustomMarketInput,
  mainGoals,
  setMainGoals,
  authLoading,
  authFullscreenLoading,
  authError,
  onSignIn,
  onSignUpNameContinue,
  onSignUpCreate,
  onVerifyCode,
  onResendVerificationCode,
  checkUsernameAvailability,
  onSubmitUsername,
  nameContinueDisabled,
  signUpSubmitDisabled,
  verifyCodeDisabled,
  usernameSubmitDisabled,
  onOnboardingNext,
  onboardingNextDisabled,
  setStep,
  setScreen,
  onboardingContentOpacity,
  onboardingContentTranslateX,
  onboardingProgressFill,
  playfairLoaded,
  AppButton,
}: AuthFlowProps) {
  const INPUT_ACCESSORY_VIEW_ID = 'signupAccessory';
  const [showSignInPassword, setShowSignInPassword] = useState(false);
  const marqueeTranslateX = useRef(new Animated.Value(0)).current;
  const credentialsLogoTranslateX = useRef(new Animated.Value(-28)).current;
  const [marqueeChunkWidth, setMarqueeChunkWidth] = useState(0);
  const [activeCodeIndex, setActiveCodeIndex] = useState(0);
  const [usernameStatus, setUsernameStatus] = useState<'idle' | 'checking' | 'taken' | 'available'>('idle');
  const [usernameCheckedValue, setUsernameCheckedValue] = useState('');
  const firstNameRef = useRef<TextInput | null>(null);
  const lastNameRef = useRef<TextInput | null>(null);
  const emailRef = useRef<TextInput | null>(null);
  const passwordRef = useRef<TextInput | null>(null);
  const confirmPasswordRef = useRef<TextInput | null>(null);
  const usernameRef = useRef<TextInput | null>(null);
  const activeSignupInputRef = useRef<TextInput | null>(null);
  const allowKeyboardDismissRef = useRef(false);
  const codeRefs = useRef<Array<TextInput | null>>([]);
  const signupKeyboardLocked =
    screen === 'signup' ||
    screen === 'signupCredentials' ||
    screen === 'signupCode' ||
    screen === 'signupUsername';
  const ROLE_OPTIONS: Specialization[] = [
    'Real Estate Agent / Broker',
    'Property Manager',
    'Investor / Wholesaler',
    'Landlord / Property Owner',
    'Vendor / Contractor',
    'Lender / Title / Insurance',
    'Other',
  ];
  const MARKET_OPTIONS = ['Orlando, FL', 'Tampa, FL', 'Miami, FL', 'Jacksonville, FL', 'Atlanta, GA'];
  const GOAL_OPTIONS = [
    'Find deals & off-market properties',
    'Manage my properties & maintenance',
    'Network with other pros',
    'Find reliable vendors/contractors',
    'Learn real estate strategies',
    'Other',
  ];

  const toggleListValue = (
    value: string,
    setter: Dispatch<SetStateAction<string[]>>,
    maxSelections?: number,
  ) => {
    setter((prev) => {
      if (prev.includes(value)) return prev.filter((v) => v !== value);
      if (maxSelections && prev.length >= maxSelections) return prev;
      return [...prev, value];
    });
  };

  const getStepTitle = () => {
    if (step === 1) return 'What best describes your role in real estate?';
    if (step === 2) return 'Which markets do you operate in?';
    return "What's your main goal with Sterling Hollow?";
  };

  const codeChars = Array.from({ length: 8 }, (_, idx) => verificationCode[idx] || '');

  const handleCodeChange = (raw: string, index: number) => {
    const sanitized = raw.replace(/\s/g, '');
    const next = [...codeChars];

    if (sanitized.length > 1) {
      const chars = sanitized.slice(0, 8).split('');
      for (let i = 0; i < 8; i += 1) {
        next[i] = chars[i] || '';
      }
      setVerificationCode(next.join(''));
      const focusIndex = Math.min(chars.length, 7);
      codeRefs.current[focusIndex]?.focus();
      setActiveCodeIndex(focusIndex);
      return;
    }

    next[index] = sanitized.slice(-1);
    setVerificationCode(next.join(''));
    if (sanitized && index < 7) {
      codeRefs.current[index + 1]?.focus();
      setActiveCodeIndex(index + 1);
    }
  };

  const handleCodeKeyPress = (key: string, index: number) => {
    if (key !== 'Backspace') return;
    if (codeChars[index]) {
      const next = [...codeChars];
      next[index] = '';
      setVerificationCode(next.join(''));
      return;
    }
    if (index > 0) {
      const next = [...codeChars];
      next[index - 1] = '';
      setVerificationCode(next.join(''));
      codeRefs.current[index - 1]?.focus();
      setActiveCodeIndex(index - 1);
    }
  };

  const trackFocusedInput = (input: TextInput | null) => {
    activeSignupInputRef.current = input;
    allowKeyboardDismissRef.current = false;
  };

  const handleAccessoryDone = () => {
    allowKeyboardDismissRef.current = true;
    Keyboard.dismiss();
    setTimeout(() => {
      allowKeyboardDismissRef.current = false;
    }, 250);
  };

  const renderSignupAccessory = () =>
    Platform.OS === 'ios' ? (
      <InputAccessoryView nativeID={INPUT_ACCESSORY_VIEW_ID}>
        <View style={styles.signupAccessory}>
          <TouchableOpacity onPress={handleAccessoryDone}>
            <Text style={styles.signupAccessoryDone}>Done</Text>
          </TouchableOpacity>
        </View>
      </InputAccessoryView>
    ) : null;

  const renderAuthBrandCard = () => (
    <AnimatedEntrance>
      <View style={[styles.authBrandCard, screen === 'signin' && styles.authBrandCardSignIn]}>
        <Image
          source={appLogo}
          style={[styles.authBrandLogo, styles.authBrandLogoSignInFit]}
          resizeMode="contain"
          accessibilityRole="image"
          accessibilityLabel="Sterling Hollow logo"
        />
        <Text style={styles.authBrandTagline} numberOfLines={2}>
          Built for real estate professionals
        </Text>
      </View>
    </AnimatedEntrance>
  );

  const renderOnboardingBrandStrip = () => (
    <View style={styles.onboardingBrandStrip}>
      <Image
        source={appLogo}
        style={styles.onboardingBrandLogo}
        resizeMode="contain"
        accessibilityRole="image"
        accessibilityLabel="Sterling Hollow logo"
      />
      <View style={styles.onboardingBrandTextCol}>
        <Text style={styles.onboardingBrandName}>Sterling Hollow</Text>
        <Text style={styles.onboardingBrandTagline} numberOfLines={1}>
          Built for real estate professionals
        </Text>
      </View>
    </View>
  );

  useEffect(() => {
    if (!marqueeChunkWidth) return;
    marqueeTranslateX.setValue(0);
    const loop = Animated.loop(
      Animated.timing(marqueeTranslateX, {
        toValue: -marqueeChunkWidth,
        duration: 28000,
        easing: Easing.linear,
        useNativeDriver: true,
      }),
    );
    loop.start();
    return () => loop.stop();
  }, [marqueeChunkWidth, marqueeTranslateX]);

  useEffect(() => {
    if (screen !== 'signupCredentials') {
      credentialsLogoTranslateX.setValue(-28);
      return;
    }
    Animated.timing(credentialsLogoTranslateX, {
      toValue: 0,
      duration: 320,
      easing: Easing.out(Easing.cubic),
      useNativeDriver: true,
    }).start();
  }, [screen, credentialsLogoTranslateX]);

  useEffect(() => {
    if (!signupKeyboardLocked) {
      allowKeyboardDismissRef.current = true;
      activeSignupInputRef.current = null;
      return;
    }

    allowKeyboardDismissRef.current = false;
    const hideSub = Keyboard.addListener('keyboardDidHide', () => {
      if (allowKeyboardDismissRef.current) return;
      if (!activeSignupInputRef.current) return;
      setTimeout(() => {
        activeSignupInputRef.current?.focus();
      }, 0);
    });

    return () => hideSub.remove();
  }, [signupKeyboardLocked]);

  useEffect(() => {
    if (screen !== 'signupUsername') return;
    const normalized = username.trim().toLowerCase();
    if (normalized.length < 3) {
      setUsernameStatus('idle');
      setUsernameCheckedValue('');
      return;
    }

    setUsernameStatus('checking');
    const timer = setTimeout(async () => {
      const available = await checkUsernameAvailability(normalized);
      setUsernameCheckedValue(normalized);
      setUsernameStatus(available ? 'available' : 'taken');
    }, 280);

    return () => clearTimeout(timer);
  }, [screen, username, checkUsernameAvailability]);

  if (screen === 'landing') {
    const showcaseCards = [
      {
        title: 'Listings',
        subtitle: 'Luxury listings',
        image:
          'https://images.unsplash.com/photo-1512918728675-ed5a9ecdebfd?auto=format&fit=crop&w=600&q=80',
      },
      {
        title: 'Connections',
        subtitle: 'Agent profiles',
        image:
          'https://images.unsplash.com/photo-1560250097-0b93528c311a?auto=format&fit=crop&w=600&q=80',
      },
      {
        title: 'Insights',
        subtitle: 'Market data',
        image:
          'https://images.unsplash.com/photo-1560520653-9e0e4c89eb11?auto=format&fit=crop&w=600&q=80',
      },
      {
        title: 'Community',
        subtitle: 'Networking hub',
        image:
          'https://images.unsplash.com/photo-1517048676732-d65bc937f952?auto=format&fit=crop&w=600&q=80',
      },
    ];

    return (
      <View style={styles.authScreenFlex}>
        <ScrollView
          contentContainerStyle={styles.landingScrollContent}
          keyboardShouldPersistTaps="handled"
          scrollEnabled={false}
          bounces={false}
          showsVerticalScrollIndicator={false}
        >
          <View style={styles.landingTopBrand}>
            <Image source={appLogo} style={styles.landingLogo} resizeMode="contain" />
          </View>

          <View style={styles.landingMarqueeContainer}>
            <Animated.View style={[styles.landingMarqueeTrack, { transform: [{ translateX: marqueeTranslateX }] }]}>
              <View
                style={styles.landingCardRow}
                onLayout={(event) => setMarqueeChunkWidth(event.nativeEvent.layout.width)}
              >
                {showcaseCards.map((card) => (
                  <View key={`a-${card.title}`} style={styles.landingShowcaseCard}>
                    <Image source={{ uri: card.image }} style={styles.landingShowcaseImage} />
                    <View style={styles.landingShowcaseMeta}>
                      <Text style={styles.landingShowcaseTitle}>{card.title}</Text>
                      <Text style={styles.landingShowcaseSubtitle}>{card.subtitle}</Text>
                    </View>
                  </View>
                ))}
              </View>
              <View style={styles.landingCardRow}>
                {showcaseCards.map((card) => (
                  <View key={`b-${card.title}`} style={styles.landingShowcaseCard}>
                    <Image source={{ uri: card.image }} style={styles.landingShowcaseImage} />
                    <View style={styles.landingShowcaseMeta}>
                      <Text style={styles.landingShowcaseTitle}>{card.title}</Text>
                      <Text style={styles.landingShowcaseSubtitle}>{card.subtitle}</Text>
                    </View>
                  </View>
                ))}
              </View>
            </Animated.View>
          </View>

          <Text style={[styles.landingHeroTitle, playfairLoaded && { fontFamily: 'PlayfairDisplay_400Regular' }]}>
            built for{'\n'}real estate
          </Text>
          <View style={styles.landingFeatureRow}>
            <View style={styles.landingFeatureItem}>
              <Ionicons name="home-outline" size={20} color="#8B7A55" />
              <Text style={styles.landingFeatureText}>Listings</Text>
            </View>
            <View style={styles.landingFeatureItem}>
              <Ionicons name="people-outline" size={20} color="#8B7A55" />
              <Text style={styles.landingFeatureText}>Connections</Text>
            </View>
            <View style={styles.landingFeatureItem}>
              <Ionicons name="stats-chart-outline" size={20} color="#8B7A55" />
              <Text style={styles.landingFeatureText}>Insights</Text>
            </View>
            <View style={[styles.landingFeatureItem, { borderRightWidth: 0 }]}>
              <Ionicons name="star-outline" size={20} color="#8B7A55" />
              <Text style={styles.landingFeatureText}>Opportunities</Text>
            </View>
          </View>

          <Text style={styles.landingSubcopy}>
            ALL THE TOOLS. ALL THE CONNECTIONS.{'\n'}
            <Text style={styles.landingSubcopyAccent}>ALL IN ONE PLACE.</Text>
          </Text>

          <View style={styles.landingActions}>
            <Text style={styles.landingLegalText}>
              By clicking Agree & join or Continue, you agree to SterlingHollow&apos;s{' '}
              <Text style={styles.landingLegalLink} onPress={() => null}>
                User Agreement
              </Text>
              ,{' '}
              <Text style={styles.landingLegalLink} onPress={() => null}>
                Privacy Policy
              </Text>{' '}
              and{' '}
              <Text style={styles.landingLegalLink} onPress={() => null}>
                Cookie Policy
              </Text>
            </Text>
            <Pressable style={styles.landingCtaButton} onPress={() => setScreen('signup')}>
              <Text style={styles.landingCtaButtonText}>Get Started</Text>
            </Pressable>
            <Pressable onPress={() => setScreen('signin')}>
              <Text style={styles.linkText}>Already have an account? Sign in</Text>
            </Pressable>
          </View>
        </ScrollView>
      </View>
    );
  }

  if (screen === 'signin') {
    return (
      <View style={styles.authScreenFlex}>
        <KeyboardAvoidingView
          style={styles.authScreenFlex}
          behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        >
          <ScrollView
            contentContainerStyle={styles.signInScrollContent}
            keyboardShouldPersistTaps="handled"
            keyboardDismissMode="none"
            showsVerticalScrollIndicator={false}
          >
            <View style={styles.signInRoot}>
              <View style={styles.signupTopRow}>
                <View style={styles.signupTopLogoWrap}>
                  <FullLogoNameOnly width={200} height={36} />
                </View>
                <Pressable onPress={() => setScreen('landing')} style={styles.signupCloseButton}>
                  <Ionicons name="close" size={22} color="#0F172A" />
                </Pressable>
              </View>
              <View style={styles.signInFormArea}>
                <View style={styles.signInFormAreaInner}>
                  <AnimatedEntrance style={styles.signInFormAnimated}>
                    <View style={[styles.authCard, styles.authSignInFormCardFlex]}>
                      <View style={styles.signInCardInner}>
                      <View style={styles.signInFormTop}>
                        <Text style={styles.signupElegantTitle}>Sign in</Text>
                        <Pressable onPress={() => setScreen('signup')}>
                          <Text style={[styles.bottomText, { marginTop: -4, marginBottom: 14 }]}>
                            or <Text style={styles.linkText}>Join SterlingHollow</Text>
                          </Text>
                        </Pressable>
                        <View style={styles.signInFieldGroup}>
                          <Text style={styles.label}>Email or username</Text>
                          <TextInput
                            autoCapitalize="none"
                            placeholder="manager@portfolio.com or @username"
                            placeholderTextColor="#94A3B8"
                            style={styles.input}
                            value={signInEmail}
                            onChangeText={setSignInEmail}
                          />
                        </View>
                        <View style={[styles.signInFieldGroup, { marginTop: 6 }]}>
                          <Text style={styles.label}>Password</Text>
                          <View style={{ position: 'relative' }}>
                            <TextInput
                              secureTextEntry={!showSignInPassword}
                              placeholder="Enter your password"
                              placeholderTextColor="#94A3B8"
                              style={[styles.input, { paddingRight: 44 }]}
                              value={signInPassword}
                              onChangeText={setSignInPassword}
                            />
                            <Pressable
                              onPress={() => setShowSignInPassword((prev) => !prev)}
                              style={{ position: 'absolute', right: 12, top: 12 }}
                              accessibilityRole="button"
                              accessibilityLabel={showSignInPassword ? 'Hide password' : 'Show password'}
                            >
                              <Ionicons
                                name={showSignInPassword ? 'eye-off-outline' : 'eye-outline'}
                                size={20}
                                color="#64748B"
                              />
                            </Pressable>
                          </View>
                          <Text style={[styles.linkText, { marginTop: 8 }]}>Forgot password?</Text>
                          {authError ? <Text style={[styles.errorText, { marginTop: 6, marginBottom: 0 }]}>Invalid Credentials</Text> : null}
                        </View>
                      </View>
                      <View style={styles.signupFooterSpacer} />
                      <View style={styles.signInFormFooter}>
                        <Pressable
                          style={[styles.flowCtaButton, authLoading && styles.flowCtaButtonDisabled]}
                          onPress={onSignIn}
                          disabled={authLoading}
                        >
                          <Text style={styles.flowCtaButtonText}>{authLoading ? 'Please wait...' : 'Continue'}</Text>
                        </Pressable>
                        <Text style={styles.signupLegalText}>
                          By clicking Continue, you agree to SterlingHollo&apos;s User Agreement, Privacy Policy and
                          Cookie Policy.
                        </Text>
                      </View>
                      </View>
                    </View>
                  </AnimatedEntrance>
                </View>
              </View>
            </View>
          </ScrollView>
        </KeyboardAvoidingView>
        {authFullscreenLoading && (
          <View style={styles.authLoadingOverlay}>
            <LoadingSvg width={220} height={220} />
          </View>
        )}
        {renderSignupAccessory()}
      </View>
    );
  }

  if (screen === 'signup') {
    return (
      <View style={styles.authScreenFlex}>
        <KeyboardAvoidingView
          style={styles.authScreenFlex}
          behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        >
          <ScrollView
            contentContainerStyle={styles.signInScrollContent}
            keyboardShouldPersistTaps="handled"
            showsVerticalScrollIndicator={false}
          >
            <View style={styles.signInRoot}>
              <View style={styles.signupTopRow}>
                <View style={styles.signupTopLogoWrap}>
                  <FullLogoNameOnly width={200} height={36} />
                </View>
                <Pressable onPress={() => setScreen('landing')} style={styles.signupCloseButton}>
                  <Ionicons name="close" size={22} color="#0F172A" />
                </Pressable>
              </View>
              <View style={styles.signInFormArea}>
                <View style={styles.signInFormAreaInner}>
                  <AnimatedEntrance style={styles.signInFormAnimated}>
                    <View style={[styles.authCard, styles.authSignInFormCardFlex]}>
                      <View style={styles.signInCardInner}>
                        <View style={styles.signInFormTop}>
                          <Text style={styles.signupElegantTitle}>Add your name</Text>
                          <View style={styles.signInFieldGroup}>
                            <Text style={styles.label}>First name</Text>
                            <TextInput
                              ref={firstNameRef}
                              autoCapitalize="words"
                              placeholder="Taylor"
                              placeholderTextColor="#94A3B8"
                              style={styles.input}
                              value={firstName}
                              onChangeText={setFirstName}
                              onFocus={() => trackFocusedInput(firstNameRef.current)}
                              inputAccessoryViewID={INPUT_ACCESSORY_VIEW_ID}
                            />
                          </View>
                          <View style={styles.signInFieldGroup}>
                            <Text style={styles.label}>Second name</Text>
                            <TextInput
                              ref={lastNameRef}
                              autoCapitalize="words"
                              placeholder="Morgan"
                              placeholderTextColor="#94A3B8"
                              style={styles.input}
                              value={lastName}
                              onChangeText={setLastName}
                              onFocus={() => trackFocusedInput(lastNameRef.current)}
                              inputAccessoryViewID={INPUT_ACCESSORY_VIEW_ID}
                            />
                          </View>
                        </View>
                        <View style={styles.signupFooterSpacer} />
                        {authError ? <Text style={styles.errorText}>{authError}</Text> : null}
                        <View style={styles.signInFormFooter}>
                          <View style={styles.signInBottomRow}>
                            <Text style={styles.bottomText}>Already have an account?</Text>
                            <Pressable onPress={() => setScreen('signin')}>
                              <Text style={styles.linkText}> Sign in</Text>
                            </Pressable>
                          </View>
                          <Pressable
                            style={[styles.flowCtaButton, (authLoading || nameContinueDisabled) && styles.flowCtaButtonDisabled]}
                            onPress={onSignUpNameContinue}
                            disabled={authLoading || nameContinueDisabled}
                          >
                            <Text style={styles.flowCtaButtonText}>Continue</Text>
                          </Pressable>
                        </View>
                      </View>
                    </View>
                  </AnimatedEntrance>
                </View>
              </View>
            </View>
          </ScrollView>
        </KeyboardAvoidingView>
        {authFullscreenLoading && (
          <View style={styles.authLoadingOverlay}>
            <LoadingSvg width={220} height={220} />
          </View>
        )}
      </View>
    );
  }

  if (screen === 'signupCredentials') {
    return (
      <View style={styles.authScreenFlex}>
        <KeyboardAvoidingView
          style={styles.authScreenFlex}
          behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        >
          <ScrollView
            contentContainerStyle={styles.signInScrollContent}
            keyboardShouldPersistTaps="handled"
            keyboardDismissMode="none"
            showsVerticalScrollIndicator={false}
          >
            <View style={styles.signInRoot}>
              <View style={styles.signupTopRowCredentials}>
                <Pressable onPress={() => setScreen('signup')} style={styles.signupBackButton}>
                  <Ionicons name="chevron-back" size={20} color="#0F172A" />
                </Pressable>
                <Animated.View style={{ transform: [{ translateX: credentialsLogoTranslateX }] }}>
                  <View style={styles.signupTopLogoWrap}>
                    <FullLogoNameOnly width={200} height={36} />
                  </View>
                </Animated.View>
                <View style={styles.signupHeaderRightSpacer} />
              </View>
              <View style={styles.signInFormArea}>
                <View style={styles.signInFormAreaInner}>
                  <AnimatedEntrance style={styles.signInFormAnimated}>
                    <View style={[styles.authCard, styles.authSignInFormCardFlex]}>
                      <View style={styles.signInCardInner}>
                        <View style={styles.signInFormTop}>
                          <Text style={styles.signupElegantTitle}>Create credentials</Text>
                          <View style={styles.signInFieldGroup}>
                            <Text style={styles.label}>Email</Text>
                            <TextInput
                              ref={emailRef}
                              keyboardType="email-address"
                              autoCapitalize="none"
                              placeholder="manager@portfolio.com"
                              placeholderTextColor="#94A3B8"
                              style={styles.input}
                              value={companyEmail}
                              onChangeText={setCompanyEmail}
                              onFocus={() => trackFocusedInput(emailRef.current)}
                              inputAccessoryViewID={INPUT_ACCESSORY_VIEW_ID}
                            />
                          </View>
                          <View style={styles.signInFieldGroup}>
                            <Text style={styles.label}>Password</Text>
                            <TextInput
                              ref={passwordRef}
                              secureTextEntry
                              placeholder="Create a secure password"
                              placeholderTextColor="#94A3B8"
                              style={styles.input}
                              value={createPassword}
                              onChangeText={setCreatePassword}
                              onFocus={() => trackFocusedInput(passwordRef.current)}
                              inputAccessoryViewID={INPUT_ACCESSORY_VIEW_ID}
                            />
                          </View>
                          <View style={styles.signInFieldGroup}>
                            <Text style={styles.label}>Confirm password</Text>
                            <TextInput
                              ref={confirmPasswordRef}
                              secureTextEntry
                              placeholder="Re-enter your password"
                              placeholderTextColor="#94A3B8"
                              style={styles.input}
                              value={confirmPassword}
                              onChangeText={setConfirmPassword}
                              onFocus={() => trackFocusedInput(confirmPasswordRef.current)}
                              inputAccessoryViewID={INPUT_ACCESSORY_VIEW_ID}
                            />
                          </View>
                        </View>
                        <View style={styles.signupFooterSpacer} />
                        {createPassword && confirmPassword && createPassword !== confirmPassword ? (
                          <Text style={styles.errorText}>Passwords do not match.</Text>
                        ) : null}
                        {authError ? <Text style={styles.errorText}>{authError}</Text> : null}
                        <View style={styles.signInFormFooter}>
                          <Pressable
                            style={[styles.flowCtaButton, (authLoading || signUpSubmitDisabled) && styles.flowCtaButtonDisabled]}
                            onPress={onSignUpCreate}
                            disabled={authLoading || signUpSubmitDisabled}
                          >
                            <Text style={styles.flowCtaButtonText}>{authLoading ? 'Creating...' : 'Continue'}</Text>
                          </Pressable>
                          <Text style={styles.signupLegalText}>
                            By clicking Agree & join or Continue, you agree to SterlingHollow&apos;s User Agreement,
                            Privacy Policy and Cookie Policy.
                          </Text>
                        </View>
                      </View>
                    </View>
                  </AnimatedEntrance>
                </View>
              </View>
            </View>
          </ScrollView>
        </KeyboardAvoidingView>
        {renderSignupAccessory()}
      </View>
    );
  }

  if (screen === 'signupCode') {
    return (
      <View style={styles.authScreenFlex}>
        <KeyboardAvoidingView
          style={styles.authScreenFlex}
          behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        >
          <ScrollView
            contentContainerStyle={styles.signInScrollContent}
            keyboardShouldPersistTaps="handled"
            keyboardDismissMode="none"
            showsVerticalScrollIndicator={false}
          >
            <View style={styles.signInRoot}>
              <View style={styles.signupTopRowCredentials}>
                <Pressable onPress={() => setScreen('signupCredentials')} style={styles.signupBackButton}>
                  <Ionicons name="chevron-back" size={20} color="#0F172A" />
                </Pressable>
                <View style={styles.signupTopLogoWrap}>
                  <FullLogoNameOnly width={200} height={36} />
                </View>
                <View style={styles.signupHeaderRightSpacer} />
              </View>
              <View style={styles.signInFormArea}>
                <View style={styles.signInFormAreaInner}>
                  <AnimatedEntrance style={styles.signInFormAnimated}>
                    <View style={[styles.authCard, styles.authSignInFormCardFlex]}>
                      <View style={styles.signInCardInner}>
                        <View style={styles.signInFormTop}>
                          <Text style={styles.signupElegantTitle}>Enter the code we sent you</Text>
                          <View style={styles.codeRow}>
                            {codeChars.map((char, idx) => (
                              <TextInput
                                key={`code-${idx}`}
                                ref={(el) => {
                                  codeRefs.current[idx] = el;
                                }}
                                style={[styles.codeBox, activeCodeIndex === idx && styles.codeBoxActive]}
                                value={char}
                                onFocus={() => {
                                  setActiveCodeIndex(idx);
                                  trackFocusedInput(codeRefs.current[idx] ?? null);
                                }}
                                onChangeText={(text) => handleCodeChange(text, idx)}
                                onKeyPress={({ nativeEvent }) => handleCodeKeyPress(nativeEvent.key, idx)}
                                maxLength={8}
                                keyboardType="number-pad"
                                autoCapitalize="none"
                                autoCorrect={false}
                                selectionColor="#8B7A55"
                                textAlign="center"
                                textContentType={idx === 0 ? 'oneTimeCode' : 'none'}
                                autoComplete={idx === 0 ? 'one-time-code' : 'off'}
                                inputAccessoryViewID={INPUT_ACCESSORY_VIEW_ID}
                              />
                            ))}
                          </View>
                          <Text style={styles.codeHintText}>we sent it to {companyEmail} to verify.</Text>
                          <Text style={styles.codeHintText}>
                            Don&apos;t see it?{' '}
                            <Text style={styles.codeResendText} onPress={onResendVerificationCode}>
                              Send Again
                            </Text>
                          </Text>
                        </View>
                        <View style={styles.signupFooterSpacer} />
                        {authError ? <Text style={styles.errorText}>{authError}</Text> : null}
                        <View style={styles.signInFormFooter}>
                          <Pressable
                            style={[styles.flowCtaButton, (authLoading || verifyCodeDisabled) && styles.flowCtaButtonDisabled]}
                            onPress={onVerifyCode}
                            disabled={authLoading || verifyCodeDisabled}
                          >
                            <Text style={styles.flowCtaButtonText}>{authLoading ? 'Verifying...' : 'Continue'}</Text>
                          </Pressable>
                        </View>
                      </View>
                    </View>
                  </AnimatedEntrance>
                </View>
              </View>
            </View>
          </ScrollView>
        </KeyboardAvoidingView>
        {renderSignupAccessory()}
      </View>
    );
  }

  if (screen === 'signupUsername') {
    return (
      <View style={styles.authScreenFlex}>
        <KeyboardAvoidingView
          style={styles.authScreenFlex}
          behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        >
          <ScrollView
            contentContainerStyle={styles.signInScrollContent}
            keyboardShouldPersistTaps="handled"
            keyboardDismissMode="none"
            showsVerticalScrollIndicator={false}
          >
            <View style={styles.signInRoot}>
              <View style={styles.signupTopRowCredentials}>
                <Pressable onPress={() => setScreen('signupCode')} style={styles.signupBackButton}>
                  <Ionicons name="chevron-back" size={20} color="#0F172A" />
                </Pressable>
                <View style={styles.signupTopLogoWrap}>
                  <FullLogoNameOnly width={200} height={36} />
                </View>
                <View style={styles.signupHeaderRightSpacer} />
              </View>
              <View style={styles.signInFormArea}>
                <View style={styles.signInFormAreaInner}>
                  <AnimatedEntrance style={styles.signInFormAnimated}>
                    <View style={[styles.authCard, styles.authSignInFormCardFlex]}>
                      <View style={styles.signInCardInner}>
                        <View style={styles.signInFormTop}>
                          <Text style={styles.signInSectionTitle}>Choose username</Text>
                          <View style={styles.signInFieldGroup}>
                            <Text style={styles.label}>Username</Text>
                            <TextInput
                              ref={usernameRef}
                              autoCapitalize="none"
                              placeholder="@taylor_morgan"
                              placeholderTextColor="#94A3B8"
                              style={styles.input}
                              value={username}
                              onChangeText={(value) => {
                                setUsername(value);
                                if (!value.trim()) {
                                  setUsernameStatus('idle');
                                  setUsernameCheckedValue('');
                                }
                              }}
                              onFocus={() => trackFocusedInput(usernameRef.current)}
                              inputAccessoryViewID={INPUT_ACCESSORY_VIEW_ID}
                            />
                          </View>
                          {usernameStatus === 'checking' ? (
                            <Text style={styles.usernameStatusText}>Checking...</Text>
                          ) : null}
                          {usernameStatus === 'taken' && usernameCheckedValue ? (
                            <Text style={styles.errorText}>{usernameCheckedValue} is taken</Text>
                          ) : null}
                          {usernameStatus === 'available' ? (
                            <View style={styles.usernameAvailableRow}>
                              <Ionicons name="checkmark-circle" size={16} color="#16A34A" />
                              <Text style={styles.usernameAvailableText}>Available</Text>
                            </View>
                          ) : null}
                        </View>
                        <View style={styles.signupFooterSpacer} />
                        {authError ? <Text style={styles.errorText}>{authError}</Text> : null}
                        <View style={styles.signInFormFooter}>
                          <Pressable
                            style={[styles.flowCtaButton, (authLoading || usernameSubmitDisabled) && styles.flowCtaButtonDisabled]}
                            onPress={onSubmitUsername}
                            disabled={authLoading || usernameSubmitDisabled}
                          >
                            <Text style={styles.flowCtaButtonText}>{authLoading ? 'Checking...' : 'Continue'}</Text>
                          </Pressable>
                        </View>
                      </View>
                    </View>
                  </AnimatedEntrance>
                </View>
              </View>
            </View>
          </ScrollView>
        </KeyboardAvoidingView>
        {renderSignupAccessory()}
      </View>
    );
  }

  return (
    <View style={styles.authScreenFlex}>
      <KeyboardAvoidingView
        style={styles.authScreenFlex}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <View style={styles.onboardingRoot}>
          <View style={styles.onboardingHeaderBand}>{renderOnboardingBrandStrip()}</View>
          <View style={styles.onboardingQuestionPanel}>
            <View style={styles.onboardingPanelInner}>
            <View style={styles.onboardingTopBlock}>
              <Text style={[styles.stepText, styles.onboardingStepMeta]}>
                Question {step} of {totalSteps}
              </Text>
              <View style={styles.progressTrack}>
                <Animated.View
                  style={[
                    styles.progressBar,
                    {
                      width: onboardingProgressFill.interpolate({
                        inputRange: [0, 100],
                        outputRange: ['0%', '100%'],
                      }),
                    },
                  ]}
                />
              </View>
            </View>

            <Animated.View
              style={[
                styles.onboardingStepAnimWrap,
                {
                  opacity: onboardingContentOpacity,
                  transform: [{ translateX: onboardingContentTranslateX }],
                },
              ]}
            >
              <Text style={styles.onboardingStepTitle}>{getStepTitle()}</Text>
              <Text style={styles.onboardingHint}>
                A few details help us personalize your experience.
              </Text>

              <View
                style={[
                  styles.onboardingStepBody,
                  (step === 1 || step === 2 || step === 3) && styles.onboardingStepBodyOptions,
                ]}
              >
                {step === 1 && (
                  <View style={styles.optionList}>
                    {ROLE_OPTIONS.map((option) => {
                      const selected = specialization === option;
                      return (
                        <Pressable
                          key={option}
                          style={[styles.optionButton, selected && styles.optionButtonSelected]}
                          onPress={() => setSpecialization(option)}
                        >
                          <Text style={[styles.optionText, selected && styles.optionTextSelected]}>
                            {option}
                          </Text>
                        </Pressable>
                      );
                    })}
                  </View>
                )}

                {step === 2 && (
                  <View style={styles.optionList}>
                    {MARKET_OPTIONS.map((market) => {
                      const selected = operatingMarkets.includes(market);
                      return (
                        <Pressable
                          key={market}
                          style={[styles.optionButton, selected && styles.optionButtonSelected]}
                          onPress={() => toggleListValue(market, setOperatingMarkets)}
                        >
                          <Text style={[styles.optionText, selected && styles.optionTextSelected]}>{market}</Text>
                        </Pressable>
                      );
                    })}
                    <View style={styles.fieldGroup}>
                      <Text style={styles.label}>Other market</Text>
                      <TextInput
                        placeholder="City, State"
                        placeholderTextColor="#94A3B8"
                        style={styles.input}
                        value={customMarketInput}
                        onChangeText={setCustomMarketInput}
                      />
                    </View>
                  </View>
                )}

                {step === 3 && (
                  <View style={styles.optionList}>
                    {GOAL_OPTIONS.map((goal) => {
                      const selected = mainGoals.includes(goal);
                      return (
                        <Pressable
                          key={goal}
                          style={[styles.optionButton, selected && styles.optionButtonSelected]}
                          onPress={() => toggleListValue(goal, setMainGoals, 2)}
                        >
                          <Text style={[styles.optionText, selected && styles.optionTextSelected]}>{goal}</Text>
                        </Pressable>
                      );
                    })}
                    <View style={styles.reviewCardOnboarding}>
                      <Text style={styles.reviewRowOnboarding}>Full name: {fullName || '-'}</Text>
                      <Text style={styles.reviewRowOnboarding}>Email: {companyEmail || '-'}</Text>
                      <Text style={styles.reviewRowOnboarding}>Username: {username || '-'}</Text>
                      <Text style={styles.reviewRowOnboarding}>Role: {specialization || '-'}</Text>
                    </View>
                  </View>
                )}
              </View>
            </Animated.View>

            <View style={styles.onboardingFooter}>
              {authError ? <Text style={styles.errorText}>{authError}</Text> : null}
              <View style={styles.onboardingActionsRow}>
                <AppButton
                  title="Back"
                  variant="secondary"
                  tone="auth"
                  size="compact"
                  disabled={step === 1}
                  onPress={() => setStep((prev) => Math.max(1, prev - 1))}
                />
                <AppButton
                  title={
                    isFinalStep
                      ? authLoading
                        ? 'Saving...'
                        : 'Finish'
                      : 'Next'
                  }
                  tone="auth"
                  size="compact"
                  disabled={authLoading || onboardingNextDisabled}
                  onPress={onOnboardingNext}
                />
              </View>
              <View style={styles.onboardingBottomRow}>
                <Text style={styles.bottomText}>Already have an account?</Text>
                <Pressable onPress={() => setScreen('signin')}>
                  <Text style={styles.linkText}> Sign in</Text>
                </Pressable>
              </View>
            </View>
            </View>
          </View>
        </View>
      </KeyboardAvoidingView>
      {authFullscreenLoading && (
        <View style={styles.authLoadingOverlay}>
          <LoadingSvg width={220} height={220} />
        </View>
      )}
      {renderSignupAccessory()}
    </View>
  );
}
