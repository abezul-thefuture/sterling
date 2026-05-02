import React from 'react';
import { HomeFeedNavigator } from './HomeFeedStack';
import type { ReactNode } from 'react';
import type { ScrollHandlerProcessed } from 'react-native-reanimated';
import type { Community } from '../communities/types';

type HomeScreenProps = {
  styles: Record<string, any>;
  openCommunitiesDrawer: () => void;
  /** Reanimated scroll handler — only wired on FeedHome so chrome hide/show matches list scroll. */
  homeListScrollHandler?: ScrollHandlerProcessed<Record<string, unknown>>;
  ContentCard: (props: { children: ReactNode; style?: any }) => ReactNode;
  feedSuccessLiked: boolean;
  setFeedSuccessLiked: (updater: (v: boolean) => boolean) => void;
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
  showComposer: boolean;
  composerHomeMode: boolean;
  homeComposeProgress: any;
  composeDraft: string;
  setComposeDraft: (value: string) => void;
  userInitials: string;
  closeHomeComposer: () => void;
};

type HomeFeedErrorBoundaryProps = {
  children: React.ReactNode;
};

type HomeFeedErrorBoundaryState = {
  hasError: boolean;
};

class HomeFeedErrorBoundary extends React.Component<
  HomeFeedErrorBoundaryProps,
  HomeFeedErrorBoundaryState
> {
  state: HomeFeedErrorBoundaryState = { hasError: false };

  static getDerivedStateFromError() {
    return { hasError: true };
  }

  componentDidCatch(error: Error, info: React.ErrorInfo) {
    console.error(
      `[HomeFeedErrorBoundary] Dashboard render crash\nname=${error.name}\nmessage=${error.message}\nstack=${error.stack || 'n/a'}\ncomponentStack=${info.componentStack || 'n/a'}`,
    );
  }

  render() {
    if (this.state.hasError) {
      return null;
    }
    return this.props.children;
  }
}

export function HomeScreen({
  styles,
  openCommunitiesDrawer,
  homeListScrollHandler,
  ContentCard,
  feedSuccessLiked,
  setFeedSuccessLiked,
  onSelectCommunityFromFeed,
  onBackToAllCommunities,
  activeCommunityName,
  activeCommunityMemberCount,
  activeCommunityDescription,
  activeCommunityAvatarUri,
  activeCommunityBannerUri,
  activeCommunityJoined,
  myCommunities,
  discoverCommunities,
  onJoinDiscoveredCommunity,
  onLeaveActiveCommunity,
  onJoinActiveCommunity,
  showComposer,
  composerHomeMode,
  homeComposeProgress,
  composeDraft,
  setComposeDraft,
  userInitials,
  closeHomeComposer,
}: HomeScreenProps) {
  return (
    <>
      <HomeFeedErrorBoundary>
        <HomeFeedNavigator
          styles={styles}
          homeListScrollHandler={homeListScrollHandler}
          ContentCard={ContentCard}
          feedSuccessLiked={feedSuccessLiked}
          setFeedSuccessLiked={setFeedSuccessLiked}
          openCommunitiesDrawer={openCommunitiesDrawer}
          onSelectCommunityFromFeed={onSelectCommunityFromFeed}
          onBackToAllCommunities={onBackToAllCommunities}
          activeCommunityName={activeCommunityName}
          activeCommunityMemberCount={activeCommunityMemberCount}
          activeCommunityDescription={activeCommunityDescription}
          activeCommunityAvatarUri={activeCommunityAvatarUri}
          activeCommunityBannerUri={activeCommunityBannerUri}
          activeCommunityJoined={activeCommunityJoined}
          myCommunities={myCommunities}
          discoverCommunities={discoverCommunities}
          onJoinDiscoveredCommunity={onJoinDiscoveredCommunity}
          onLeaveActiveCommunity={onLeaveActiveCommunity}
          onJoinActiveCommunity={onJoinActiveCommunity}
        />
      </HomeFeedErrorBoundary>
    </>
  );
}
