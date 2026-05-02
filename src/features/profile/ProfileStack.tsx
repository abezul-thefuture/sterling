import { NavigationContainer, NavigationIndependentTree } from '@react-navigation/native';
import { createNativeStackNavigator, type NativeStackNavigationOptions } from '@react-navigation/native-stack';
import type { ReactNode } from 'react';
import { ProfilePanel } from './ProfilePanel';

type ProfileStackParamList = {
  ProfileMain: undefined;
  ProfileSettings: undefined;
};

type ProfileStackProps = {
  styles: Record<string, any>;
  profileSubTab: 'posts' | 'comments' | 'about';
  setProfileSubTab: (value: 'posts' | 'comments' | 'about') => void;
  displayName: string;
  specialization: string;
  companyEmail: string;
  userInitials: string;
  profileHandleSlug: string;
  profilePostMeta: string;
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
  ContentCard: (props: { children: ReactNode; style?: any }) => ReactNode;
  AppButton: (props: { title: string; variant?: 'primary' | 'secondary'; onPress?: () => void }) => ReactNode;
};

const Stack = createNativeStackNavigator<ProfileStackParamList>();
const profileStackContentStyle = { backgroundColor: 'transparent' } as const;
const profilePushedOptions: NativeStackNavigationOptions = {
  headerShown: false,
  gestureEnabled: true,
  fullScreenGestureEnabled: true,
  animation: 'default',
  gestureDirection: 'horizontal',
  contentStyle: profileStackContentStyle,
};

export function ProfileStack(props: ProfileStackProps) {
  return (
    <NavigationIndependentTree>
      <NavigationContainer>
        <Stack.Navigator
          initialRouteName="ProfileMain"
          screenOptions={{
            headerShown: false,
            contentStyle: profileStackContentStyle,
          }}
        >
          <Stack.Screen
            name="ProfileMain"
            options={{
              gestureEnabled: false,
              animation: 'default',
            }}
          >
            {(screenProps) => (
              <ProfilePanel
                {...props}
                profileSurface="public"
                setProfileSurface={(value) => {
                  if (value === 'settings') {
                    screenProps.navigation.navigate('ProfileSettings');
                  }
                }}
              />
            )}
          </Stack.Screen>
          <Stack.Screen name="ProfileSettings" options={profilePushedOptions}>
            {(screenProps) => (
              <ProfilePanel
                {...props}
                profileSurface="settings"
                setProfileSurface={(value) => {
                  if (value === 'public') {
                    screenProps.navigation.goBack();
                  }
                }}
              />
            )}
          </Stack.Screen>
        </Stack.Navigator>
      </NavigationContainer>
    </NavigationIndependentTree>
  );
}
