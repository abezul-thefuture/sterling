import { createContext, useCallback, useContext, useMemo } from 'react';
import {
  createNavigationContainerRef,
  DefaultTheme,
  NavigationContainer,
  NavigationIndependentTree,
  useFocusEffect,
} from '@react-navigation/native';
import {
  createStackNavigator,
  type StackNavigationOptions,
  type StackScreenProps,
} from '@react-navigation/stack';
import type { ReactNode } from 'react';
import type { ScrollHandlerProcessed } from 'react-native-reanimated';
import { Dimensions } from 'react-native';
import { FeedPanel } from '../feed/FeedPanel';
import { ExploreCommunitiesScreen } from '../communities/ExploreCommunitiesScreen';
import { MemberProfileScreen } from './MemberProfileScreen';
import type { Community } from '../communities/types';

export type HomeFeedStackParamList = {
  FeedHome: undefined;
  CommunityFeed: { communityId: string };
  ExploreCommunities: undefined;
  MemberProfile: { name: string; initials: string; meta: string };
};

export const homeFeedNavigationRef = createNavigationContainerRef<HomeFeedStackParamList>();

const Stack = createStackNavigator<HomeFeedStackParamList>();

const homeStackContentStyle = { flex: 1, backgroundColor: '#EEF2FF' as const };

const homeFeedNavTheme = {
  ...DefaultTheme,
  colors: { ...DefaultTheme.colors, background: '#EEF2FF' },
};

const pushedCardScreenOptions: StackNavigationOptions = {
  presentation: 'card',
  gestureEnabled: true,
  headerShown: false,
  animation: 'default',
  gestureDirection: 'horizontal',
  cardStyle: homeStackContentStyle,
  gestureResponseDistance: Dimensions.get('window').width,
};

export type HomeFeedNavigatorProps = {
  styles: Record<string, any>;
  homeListScrollHandler?: ScrollHandlerProcessed<Record<string, unknown>>;
  ContentCard: (props: { children: ReactNode; style?: any }) => ReactNode;
  feedSuccessLiked: boolean;
  setFeedSuccessLiked: (updater: (v: boolean) => boolean) => void;
  openCommunitiesDrawer: () => void;
  onSelectCommunityFromFeed: (communityId: string) => void;
  onBackToAllCommunities: () => void;
  activeCommunityName: string;
  activeCommunityMemberCount: number | null;
  activeCommunityDescription: string;
  activeCommunityAvatarUri: string;
  activeCommunityBannerUri: string;
  activeCommunityJoined: boolean;
  myCommunities: Community[];
  discoverCommunities: Community[];
  onJoinDiscoveredCommunity: (community: Community) => void;
  onLeaveActiveCommunity: () => void;
  onJoinActiveCommunity: () => void;
};

const HomeFeedPropsContext = createContext<HomeFeedNavigatorProps | null>(null);

function useHomeFeedProps(): HomeFeedNavigatorProps {
  const v = useContext(HomeFeedPropsContext);
  if (!v) throw new Error('HomeFeed navigator props missing');
  return v;
}

type FeedHomeProps = StackScreenProps<HomeFeedStackParamList, 'FeedHome'>;

function FeedHomeScreen({ navigation }: FeedHomeProps) {
  const p = useHomeFeedProps();

  useFocusEffect(
    useCallback(() => {
      p.onBackToAllCommunities();
    }, [p.onBackToAllCommunities]),
  );

  const openCommunity = useCallback(
    (communityId: string) => {
      p.onSelectCommunityFromFeed(communityId);
      navigation.navigate('CommunityFeed', { communityId });
    },
    [navigation, p.onSelectCommunityFromFeed],
  );

  return (
    <FeedPanel
      styles={p.styles}
      ContentCard={p.ContentCard}
      feedSuccessLiked={p.feedSuccessLiked}
      setFeedSuccessLiked={p.setFeedSuccessLiked}
      onOpenMemberProfile={(member) => navigation.navigate('MemberProfile', member)}
      activeCommunityId={null}
      activeCommunityName={p.activeCommunityName}
      activeCommunityMemberCount={p.activeCommunityMemberCount}
      activeCommunityDescription={p.activeCommunityDescription}
      activeCommunityAvatarUri={p.activeCommunityAvatarUri}
      activeCommunityBannerUri={p.activeCommunityBannerUri}
      activeCommunityJoined={p.activeCommunityJoined}
      onOpenCommunitiesDrawer={p.openCommunitiesDrawer}
      onSelectCommunityFromFeed={openCommunity}
      onBackToAllCommunities={() => {}}
      onLeaveActiveCommunity={p.onLeaveActiveCommunity}
      onJoinActiveCommunity={p.onJoinActiveCommunity}
      listScrollHandler={p.homeListScrollHandler}
    />
  );
}

type CommunityFeedProps = StackScreenProps<HomeFeedStackParamList, 'CommunityFeed'>;

function CommunityFeedScreen({ navigation, route }: CommunityFeedProps) {
  const p = useHomeFeedProps();
  const { communityId } = route.params;

  useFocusEffect(
    useCallback(() => {
      p.onSelectCommunityFromFeed(communityId);
    }, [communityId, p.onSelectCommunityFromFeed]),
  );

  const switchCommunity = useCallback(
    (id: string) => {
      p.onSelectCommunityFromFeed(id);
      navigation.navigate('CommunityFeed', { communityId: id });
    },
    [navigation, p.onSelectCommunityFromFeed],
  );

  return (
    <FeedPanel
      styles={p.styles}
      ContentCard={p.ContentCard}
      feedSuccessLiked={p.feedSuccessLiked}
      setFeedSuccessLiked={p.setFeedSuccessLiked}
      onOpenMemberProfile={(member) => navigation.navigate('MemberProfile', member)}
      activeCommunityId={communityId}
      activeCommunityName={p.activeCommunityName}
      activeCommunityMemberCount={p.activeCommunityMemberCount}
      activeCommunityDescription={p.activeCommunityDescription}
      activeCommunityAvatarUri={p.activeCommunityAvatarUri}
      activeCommunityBannerUri={p.activeCommunityBannerUri}
      activeCommunityJoined={p.activeCommunityJoined}
      onOpenCommunitiesDrawer={p.openCommunitiesDrawer}
      onSelectCommunityFromFeed={switchCommunity}
      onBackToAllCommunities={() => navigation.goBack()}
      onLeaveActiveCommunity={p.onLeaveActiveCommunity}
      onJoinActiveCommunity={p.onJoinActiveCommunity}
    />
  );
}

type MemberProfileNavProps = StackScreenProps<HomeFeedStackParamList, 'MemberProfile'>;

function MemberProfileRoute({ navigation, route }: MemberProfileNavProps) {
  const p = useHomeFeedProps();
  return (
    <MemberProfileScreen
      styles={p.styles}
      member={route.params}
      onGoBack={() => navigation.goBack()}
      ContentCard={p.ContentCard}
    />
  );
}

type ExploreNavProps = StackScreenProps<HomeFeedStackParamList, 'ExploreCommunities'>;

function ExploreCommunitiesRoute({ navigation }: ExploreNavProps) {
  const p = useHomeFeedProps();
  return (
    <ExploreCommunitiesScreen
      myCommunities={p.myCommunities}
      discoverCommunities={p.discoverCommunities}
      onJoinDiscoveredCommunity={p.onJoinDiscoveredCommunity}
      onGoBack={() => navigation.goBack()}
    />
  );
}

export function HomeFeedNavigator(props: HomeFeedNavigatorProps) {
  const value = useMemo(() => props, [props]);

  return (
    <HomeFeedPropsContext.Provider value={value}>
      <NavigationIndependentTree>
        <NavigationContainer ref={homeFeedNavigationRef} theme={homeFeedNavTheme}>
          <Stack.Navigator
            initialRouteName="FeedHome"
            screenOptions={{
              headerShown: false,
              cardStyle: homeStackContentStyle,
            }}
          >
            <Stack.Screen
              name="FeedHome"
              component={FeedHomeScreen}
              options={{
                gestureEnabled: false,
                animation: 'default',
              }}
            />
            <Stack.Screen name="CommunityFeed" component={CommunityFeedScreen} options={pushedCardScreenOptions} />
            <Stack.Screen
              name="ExploreCommunities"
              component={ExploreCommunitiesRoute}
              options={pushedCardScreenOptions}
            />
            <Stack.Screen name="MemberProfile" component={MemberProfileRoute} options={pushedCardScreenOptions} />
          </Stack.Navigator>
        </NavigationContainer>
      </NavigationIndependentTree>
    </HomeFeedPropsContext.Provider>
  );
}
