import { Ionicons } from '@expo/vector-icons';
import BottomSheet, {
  BottomSheetBackdrop,
  BottomSheetScrollView,
  BottomSheetTextInput,
  BottomSheetView,
} from '@gorhom/bottom-sheet';
import type { BottomSheetBackdropProps } from '@gorhom/bottom-sheet';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import Reanimated, { type ScrollHandlerProcessed } from 'react-native-reanimated';
import {
  Dimensions,
  FlatList,
  Image,
  Keyboard,
  Modal,
  Platform,
  Pressable,
  RefreshControl,
  ScrollView,
  Text,
  TextInput,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { FeedMediaCarousel } from './FeedMediaCarousel';
import { supabase } from '../../lib/supabase';

type FeedPostHeaderProps = {
  styles: Record<string, any>;
  initials: string;
  name: string;
  meta: string;
  time: string;
  onOpenProfile?: () => void;
};

export function FeedPostHeader({
  styles,
  initials,
  name,
  meta,
  time,
  onOpenProfile,
}: FeedPostHeaderProps) {
  return (
    <View style={styles.feedPostHeader}>
      <Pressable
        onPress={onOpenProfile}
        style={({ pressed }) => [styles.feedPostAvatar, pressed && onOpenProfile ? { opacity: 0.85 } : undefined]}
      >
        <Text style={styles.feedPostAvatarText}>{initials}</Text>
      </Pressable>
      <Pressable
        onPress={onOpenProfile}
        style={({ pressed }) => [
          styles.feedPostHeaderMain,
          pressed && onOpenProfile ? { opacity: 0.85 } : undefined,
        ]}
      >
        <Text style={styles.feedPostName}>{name}</Text>
        <Text style={styles.feedPostMeta}>{meta}</Text>
      </Pressable>
      <Text style={styles.feedPostTime}>{time}</Text>
    </View>
  );
}

type FeedStandardEngagementProps = {
  styles: Record<string, any>;
  liked: boolean;
  onToggleLike: () => void;
  likedCountLabel: string;
  unlikedCountLabel: string;
  onCommentPress?: () => void;
};

export function FeedStandardEngagement({
  styles,
  liked,
  onToggleLike,
  likedCountLabel,
  unlikedCountLabel,
  onCommentPress,
}: FeedStandardEngagementProps) {
  return (
    <View style={styles.feedEngagementRow}>
      <Pressable
        onPress={onToggleLike}
        style={({ pressed }) => [styles.feedEngagementBtn, pressed && styles.feedEngagementBtnPressed]}
        accessibilityRole="button"
        accessibilityLabel={liked ? 'Unlike post' : 'Like post'}
      >
        <Ionicons name={liked ? 'heart' : 'heart-outline'} size={22} color={liked ? '#EF4444' : '#64748B'} />
        <Text style={styles.feedEngagementLabel}>{liked ? likedCountLabel : unlikedCountLabel}</Text>
      </Pressable>
      <Pressable
        onPress={onCommentPress}
        style={({ pressed }) => [styles.feedEngagementBtn, pressed && styles.feedEngagementBtnPressed]}
        accessibilityRole="button"
        accessibilityLabel="Comment on post"
      >
        <Ionicons name="chatbubble-outline" size={21} color="#64748B" />
        <Text style={styles.feedEngagementLabel}>Comment</Text>
      </Pressable>
      <View style={styles.feedEngagementSpacer} />
      <Pressable
        style={({ pressed }) => [styles.feedEngagementBtn, pressed && styles.feedEngagementBtnPressed]}
        accessibilityRole="button"
        accessibilityLabel="Share post"
      >
        <Ionicons name="share-social-outline" size={20} color="#64748B" />
        <Text style={styles.feedEngagementLabel}>Share</Text>
      </Pressable>
    </View>
  );
}

type FeedPost = {
  id: string;
  communityId: string;
  communityTag: string;
  initials: string;
  name: string;
  meta: string;
  time: string;
  body: string;
  media: { uri: string; label: string }[];
  chips: string[];
  likedCounts: { on: string; off: string };
};

const AnimatedFeedList = Reanimated.createAnimatedComponent(FlatList) as typeof FlatList<FeedPost>;

type FeedPanelProps = {
  styles: Record<string, any>;
  ContentCard: (props: { children: React.ReactNode; style?: any }) => React.ReactNode;
  feedSuccessLiked: boolean;
  setFeedSuccessLiked: (updater: (v: boolean) => boolean) => void;
  onOpenMemberProfile: (member: { name: string; initials: string; meta: string }) => void;
  activeCommunityId: string | null;
  activeCommunityName: string;
  activeCommunityMemberCount: number | null;
  activeCommunityDescription: string;
  activeCommunityAvatarUri: string;
  activeCommunityBannerUri: string;
  activeCommunityJoined: boolean;
  onOpenCommunitiesDrawer: () => void;
  onSelectCommunityFromFeed: (communityId: string) => void;
  onBackToAllCommunities: () => void;
  onLeaveActiveCommunity: () => void;
  onJoinActiveCommunity: () => void;
  /** When set (Feed home only), drives App tab bar / header hide-on-scroll via Reanimated. */
  listScrollHandler?: ScrollHandlerProcessed<Record<string, unknown>>;
};

export function FeedPanel({
  styles,
  ContentCard,
  feedSuccessLiked,
  setFeedSuccessLiked,
  onOpenMemberProfile,
  activeCommunityId,
  activeCommunityName,
  activeCommunityMemberCount,
  activeCommunityDescription,
  activeCommunityAvatarUri,
  activeCommunityBannerUri,
  activeCommunityJoined,
  onOpenCommunitiesDrawer,
  onSelectCommunityFromFeed,
  onBackToAllCommunities,
  onLeaveActiveCommunity,
  onJoinActiveCommunity,
  listScrollHandler,
}: FeedPanelProps) {
  const insets = useSafeAreaInsets();
  const [showCommentsSheet, setShowCommentsSheet] = useState(false);
  const [commentDraft, setCommentDraft] = useState('');
  const commentsModalOpenRef = useRef(false);
  const commentsSnapPoints = useMemo(() => ['70%', '92%'] as const, []);
  const renderCommentsBackdrop = useCallback(
    (props: BottomSheetBackdropProps) => (
      <BottomSheetBackdrop {...props} disappearsOnIndex={-1} appearsOnIndex={0} pressBehavior="close" />
    ),
    [],
  );
  const sampleComments = [
    { name: 'Jordan Lee', text: 'Great results. Do you mind sharing vendor timeline?', time: '14m' },
    { name: 'Casey Rivera', text: 'This is super helpful. Saved us time on our own prep.', time: '7m' },
  ];
  const [liveFeedPosts, setLiveFeedPosts] = useState<FeedPost[]>([]);
  const [feedLoading, setFeedLoading] = useState(false);
  const [isFeedRefreshing, setIsFeedRefreshing] = useState(false);

  const loadFeedPosts = useCallback(async () => {
      setFeedLoading(true);
      try {
        const query = supabase
          .from('posts')
          .select('id,community_id,author_id,body,image_url,created_at,status')
          .eq('status', 'active')
          .order('created_at', { ascending: false })
          .limit(120);
        const scoped = activeCommunityId ? query.eq('community_id', activeCommunityId) : query;
        const { data, error } = await scoped;
        if (error) {
          console.error('Failed to load feed posts (full):', error);
          setLiveFeedPosts([]);
          return;
        }
        const rows = (data ?? []) as Array<Record<string, any>>;
        const authorIds = Array.from(
          new Set(rows.map((row) => String(row?.author_id ?? '')).filter(Boolean)),
        );
        const communityIds = Array.from(
          new Set(rows.map((row) => String(row?.community_id ?? '')).filter(Boolean)),
        );

        const [profilesRes, communitiesRes] = await Promise.all([
          authorIds.length
            ? supabase.from('profiles').select('id,full_name,role').in('id', authorIds)
            : Promise.resolve({ data: [], error: null } as any),
          communityIds.length
            ? supabase.from('communities').select('id,name').in('id', communityIds)
            : Promise.resolve({ data: [], error: null } as any),
        ]);
        if (profilesRes.error) {
          console.error('Failed to load post authors (full):', profilesRes.error);
        }
        if (communitiesRes.error) {
          console.error('Failed to load post communities (full):', communitiesRes.error);
        }
        const profilesMap = new Map<string, { full_name?: string; role?: string }>(
          ((profilesRes.data ?? []) as Array<any>).map((row) => [String(row.id), row]),
        );
        const communitiesMap = new Map<string, { name?: string }>(
          ((communitiesRes.data ?? []) as Array<any>).map((row) => [String(row.id), row]),
        );

        const mapped: FeedPost[] = rows.map((row, idx) => {
          const author = profilesMap.get(String(row?.author_id ?? ''));
          const community = communitiesMap.get(String(row?.community_id ?? ''));
          const fullName = String(author?.full_name ?? 'Member').trim() || 'Member';
          const initials = fullName
            .split(' ')
            .map((x) => x[0])
            .filter(Boolean)
            .slice(0, 2)
            .join('')
            .toUpperCase();
          const createdAt = row?.created_at ? new Date(String(row.created_at)) : null;
          const hoursAgo = createdAt ? Math.max(1, Math.round((Date.now() - createdAt.getTime()) / 3600000)) : null;
          const timeLabel = hoursAgo ? `${hoursAgo}h ago` : 'Just now';
          const communityName = String(community?.name ?? 'Community');
          const postId = String(row?.id ?? `post-${idx}`);
          const imageUrl = typeof row?.image_url === 'string' ? row.image_url.trim() : '';
          return {
            id: postId,
            communityId: String(row?.community_id ?? ''),
            communityTag: `r/${communityName.replace(/\s+/g, '')}`,
            initials: initials || 'M',
            name: fullName,
            meta: String(author?.role ?? 'Member'),
            time: timeLabel,
            body: String(row?.body ?? ''),
            media: imageUrl ? [{ uri: imageUrl, label: `${communityName} post image` }] : [],
            chips: [],
            likedCounts: { on: '0', off: '0' },
          };
        });
        setLiveFeedPosts(mapped);
      } catch (e) {
        console.error('Failed to load feed posts (exception):', e);
        setLiveFeedPosts([]);
      } finally {
        setFeedLoading(false);
      }
  }, [activeCommunityId]);
  useEffect(() => {
    loadFeedPosts();
  }, [loadFeedPosts]);
  const handleFeedRefresh = useCallback(async () => {
    if (isFeedRefreshing) return;
    setIsFeedRefreshing(true);
    try {
      await loadFeedPosts();
    } finally {
      setIsFeedRefreshing(false);
    }
  }, [isFeedRefreshing, loadFeedPosts]);

  const closeCommentsSheet = useCallback(() => {
    commentsModalOpenRef.current = false;
    Keyboard.dismiss();
    setShowCommentsSheet(false);
    if (Platform.OS === 'web') {
      setCommentDraft('');
    }
  }, []);

  useEffect(() => {
    if (!activeCommunityId) return;
    closeCommentsSheet();
  }, [activeCommunityId, closeCommentsSheet]);

  const handleSelectCommunityFromFeed = useCallback(
    (communityId: string) => {
      closeCommentsSheet();
      onSelectCommunityFromFeed(communityId);
    },
    [closeCommentsSheet, onSelectCommunityFromFeed],
  );

  const renderFeedContent = () => {
    const currentActiveCommunityId = activeCommunityId;
    const includeCommentsModal = true;
    const feedListSelfScroll = true;
    const currentVisiblePosts = currentActiveCommunityId
      ? liveFeedPosts.filter((post) => post.communityId === currentActiveCommunityId)
      : liveFeedPosts;
    const heroFallbackPost = currentVisiblePosts[0] ?? null;
    const heroName =
      currentActiveCommunityId && activeCommunityName && activeCommunityName !== 'All Communities'
        ? activeCommunityName
        : heroFallbackPost?.communityTag?.replace(/^r\//, '') || 'Community';
    const heroDescription =
      currentActiveCommunityId && activeCommunityDescription
        ? activeCommunityDescription
        : 'Community posts and updates from your network.';
    const heroBannerUri =
      currentActiveCommunityId && activeCommunityBannerUri
        ? activeCommunityBannerUri
        : `https://picsum.photos/seed/community-banner-${currentActiveCommunityId || 'all'}/1200/560`;
    const heroAvatarUri =
      currentActiveCommunityId && activeCommunityAvatarUri
        ? activeCommunityAvatarUri
        : `https://picsum.photos/seed/community-avatar-${currentActiveCommunityId || 'all'}/180/180`;
    const heroMemberCount =
      currentActiveCommunityId && activeCommunityMemberCount != null ? activeCommunityMemberCount : 0;

    const listHeader =
      currentActiveCommunityId ? (
        <View style={styles.feedCommunityHeroFullBleed}>
          <Image source={{ uri: heroBannerUri }} style={styles.feedCommunityHeroBanner} />
          <View style={styles.feedCommunityHeroOverlay} />
          <View style={styles.feedCommunityHeroContent}>
            <Pressable
              onPress={onBackToAllCommunities}
              style={({ pressed }) => [styles.feedCommunityBackBtn, pressed && { opacity: 0.82 }]}
              accessibilityRole="button"
              accessibilityLabel="Back to all communities"
            >
              <Ionicons name="arrow-back" size={16} color="#E2E8F0" />
            </Pressable>
            <View style={styles.feedCommunityHeroIdentityRow}>
              <Image source={{ uri: heroAvatarUri }} style={styles.feedCommunityHeroAvatar} />
              <View style={styles.feedCommunityHeroMetaWrap}>
                <View style={styles.feedCommunityHeroNameRow}>
                  <Text style={styles.feedCommunityHeroName} numberOfLines={1}>
                    {heroName}
                  </Text>
                  <Pressable
                    onPress={activeCommunityJoined ? onLeaveActiveCommunity : onJoinActiveCommunity}
                    style={({ pressed }) => [styles.feedLeaveBtn, pressed && { opacity: 0.85 }]}
                  >
                    <Ionicons
                      name={activeCommunityJoined ? 'log-out-outline' : 'add-outline'}
                      size={13}
                      color={activeCommunityJoined ? '#B91C1C' : '#166534'}
                    />
                    <Text
                      style={[
                        styles.feedLeaveBtnText,
                        !activeCommunityJoined && styles.feedJoinBtnText,
                      ]}
                    >
                      {activeCommunityJoined ? 'Leave' : 'Join'}
                    </Text>
                  </Pressable>
                </View>
                <Text style={styles.feedCommunityHeroMembers}>
                  {heroMemberCount.toLocaleString()} members
                </Text>
              </View>
            </View>
            <Text style={styles.feedCommunityHeroBio} numberOfLines={2}>
              {heroDescription}
            </Text>
          </View>
        </View>
      ) : null;

    const renderPostItem = ({ item: post }: { item: FeedPost }) => (
      <ContentCard>
        <Pressable
          onPress={() => handleSelectCommunityFromFeed(post.communityId)}
          style={({ pressed }) => [styles.feedCommunityTagBtn, pressed && { opacity: 0.82 }]}
        >
          <Text style={styles.routeChip}>{post.communityTag}</Text>
        </Pressable>
        <FeedPostHeader
          styles={styles}
          initials={post.initials}
          name={post.name}
          meta={post.meta}
          time={post.time}
          onOpenProfile={() =>
            onOpenMemberProfile({
              name: post.name,
              initials: post.initials,
              meta: post.meta,
            })
          }
        />
        <View>
          <Text style={styles.feedBody}>{post.body}</Text>
          {post.media.length > 0 ? <FeedMediaCarousel styles={styles} slides={post.media} /> : null}
          {post.chips.length > 0 ? (
            <View style={styles.chipRow}>
              {post.chips.map((chip) => (
                <Text key={`${post.id}-${chip}`} style={styles.routeChip}>
                  {chip}
                </Text>
              ))}
            </View>
          ) : null}
        </View>
        <FeedStandardEngagement
          styles={styles}
          liked={post.id === 'p-1' ? feedSuccessLiked : false}
          onToggleLike={() => (post.id === 'p-1' ? setFeedSuccessLiked((v) => !v) : undefined)}
          likedCountLabel={post.likedCounts.on}
          unlikedCountLabel={post.likedCounts.off}
          onCommentPress={() => setShowCommentsSheet(true)}
        />
      </ContentCard>
    );

    const listEmpty = (
      <ContentCard>
        <Text style={styles.feedBody}>
          {feedLoading ? 'Loading posts...' : 'No posts yet in this community. Start the conversation with your first post.'}
        </Text>
      </ContentCard>
    );

    const needsSheetMinHeight = includeCommentsModal && Platform.OS !== 'web' && !currentActiveCommunityId;

    const containerStyle = [
      { backgroundColor: '#EEF2FF' },
      { flex: 1 },
      { paddingHorizontal: 14 },
      needsSheetMinHeight ? { minHeight: Dimensions.get('window').height } : null,
    ];

    return (
      <View style={containerStyle}>
        <AnimatedFeedList
          data={currentVisiblePosts}
          keyExtractor={(item) => item.id}
          scrollEnabled={feedListSelfScroll}
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
          keyboardDismissMode={Platform.OS === 'ios' ? 'interactive' : 'on-drag'}
          {...(Platform.OS === 'ios' ? { contentInsetAdjustmentBehavior: 'never' as const } : {})}
          style={{ flex: 1, backgroundColor: '#EEF2FF' }}
          ListHeaderComponent={listHeader}
          ListEmptyComponent={listEmpty}
          renderItem={renderPostItem}
          onScroll={listScrollHandler}
          scrollEventThrottle={16}
          refreshControl={
            Platform.OS === 'ios' ? (
              <RefreshControl refreshing={isFeedRefreshing} onRefresh={handleFeedRefresh} />
            ) : undefined
          }
          contentContainerStyle={{
            flexGrow: 1,
            backgroundColor: '#EEF2FF',
            paddingBottom: 14,
            gap: 12,
          }}
        />

        {includeCommentsModal && Platform.OS === 'web' ? (
          <Modal visible={showCommentsSheet} transparent animationType="fade" onRequestClose={closeCommentsSheet}>
            <View style={styles.feedCommentsSheetOverlay}>
              <Pressable style={styles.feedCommentsSheetBackdrop} onPress={closeCommentsSheet} />
              <View
                style={[
                  styles.feedCommentsSheet,
                  { maxHeight: Math.round(Dimensions.get('window').height * 0.72) },
                ]}
              >
                <View style={styles.feedCommentsSheetKeyboard}>
                  <View style={styles.feedCommentsHandleWrap}>
                    <View style={styles.feedCommentsHandle} />
                    <Text style={styles.feedCommentsSheetTitle}>Comments</Text>
                  </View>
                  <ScrollView
                    style={{ flex: 1, minHeight: 0 }}
                    contentContainerStyle={[styles.feedCommentsSheetBody, { paddingBottom: 24 }]}
                    keyboardShouldPersistTaps="handled"
                    keyboardDismissMode="on-drag"
                    showsVerticalScrollIndicator={false}
                  >
                    {sampleComments.map((c) => (
                      <View key={`${c.name}-${c.time}`} style={styles.feedCommentRowCompact}>
                        <View style={styles.feedCommentAvatar}>
                          <Text style={styles.feedCommentAvatarText}>
                            {c.name
                              .split(' ')
                              .map((x) => x[0])
                              .slice(0, 2)
                              .join('')}
                          </Text>
                        </View>
                        <View style={{ flex: 1 }}>
                          <View style={styles.rowBetween}>
                            <Text style={styles.feedCommentNameCompact}>{c.name}</Text>
                            <Text style={styles.feedCommentTimeCompact}>{c.time}</Text>
                          </View>
                          <Text style={styles.feedCommentTextCompact}>{c.text}</Text>
                        </View>
                      </View>
                    ))}
                  </ScrollView>
                  <View
                    style={[
                      styles.feedCommentsSheetComposer,
                      { position: 'relative', left: 0, right: 0, bottom: 0, marginTop: 10, marginBottom: 12 },
                    ]}
                  >
                    <View style={styles.feedCommentAvatar}>
                      <Text style={styles.feedCommentAvatarText}>ME</Text>
                    </View>
                    <TextInput
                      value={commentDraft}
                      onChangeText={setCommentDraft}
                      placeholder="Share your thoughts"
                      placeholderTextColor="#94A3B8"
                      style={styles.feedCommentsSheetInput}
                    />
                    <Pressable
                      style={styles.feedCommentsSheetSendBtn}
                      accessibilityRole="button"
                      accessibilityLabel="Send comment"
                    >
                      <Ionicons name="send" size={14} color="#FFFFFF" />
                    </Pressable>
                  </View>
                </View>
              </View>
            </View>
          </Modal>
        ) : null}

        {includeCommentsModal && Platform.OS !== 'web' ? (
          <BottomSheet
            index={showCommentsSheet ? 0 : -1}
            snapPoints={[...commentsSnapPoints]}
            enableDynamicSizing={false}
            enablePanDownToClose
            enableContentPanningGesture={false}
            enableHandlePanningGesture
            simultaneousHandlers={undefined}
            keyboardBehavior="interactive"
            keyboardBlurBehavior="restore"
            android_keyboardInputMode="adjustResize"
            bottomInset={insets.bottom}
            backdropComponent={renderCommentsBackdrop}
            backgroundStyle={{
              backgroundColor: '#FFFFFF',
              borderTopLeftRadius: 20,
              borderTopRightRadius: 20,
              borderTopWidth: 1,
              borderColor: '#E2E8F0',
            }}
            handleIndicatorStyle={{ width: 40, backgroundColor: '#CBD5E1' }}
            onChange={(index) => {
              commentsModalOpenRef.current = index >= 0;
            }}
            onClose={() => {
              commentsModalOpenRef.current = false;
              setCommentDraft('');
              setShowCommentsSheet(false);
            }}
          >
            <BottomSheetView style={{ flex: 1 }}>
              <Text style={[styles.feedCommentsSheetTitle, { marginTop: 6 }]}>Comments</Text>
              <BottomSheetScrollView
                style={{ flex: 1 }}
                contentContainerStyle={[styles.feedCommentsSheetBody, { paddingBottom: 24 }]}
                keyboardShouldPersistTaps="handled"
              >
                {sampleComments.map((c) => (
                  <View key={`${c.name}-${c.time}`} style={styles.feedCommentRowCompact}>
                    <View style={styles.feedCommentAvatar}>
                      <Text style={styles.feedCommentAvatarText}>
                        {c.name
                          .split(' ')
                          .map((x) => x[0])
                          .slice(0, 2)
                          .join('')}
                      </Text>
                    </View>
                    <View style={{ flex: 1 }}>
                      <View style={styles.rowBetween}>
                        <Text style={styles.feedCommentNameCompact}>{c.name}</Text>
                        <Text style={styles.feedCommentTimeCompact}>{c.time}</Text>
                      </View>
                      <Text style={styles.feedCommentTextCompact}>{c.text}</Text>
                    </View>
                  </View>
                ))}
              </BottomSheetScrollView>
              <View
                style={[
                  styles.feedCommentsSheetComposer,
                  { position: 'relative', left: 0, right: 0, bottom: 0, marginTop: 10, marginBottom: 12 },
                ]}
              >
                <View style={styles.feedCommentAvatar}>
                  <Text style={styles.feedCommentAvatarText}>ME</Text>
                </View>
                <BottomSheetTextInput
                  value={commentDraft}
                  onChangeText={setCommentDraft}
                  placeholder="Share your thoughts"
                  placeholderTextColor="#94A3B8"
                  style={styles.feedCommentsSheetInput}
                />
                <Pressable
                  style={styles.feedCommentsSheetSendBtn}
                  accessibilityRole="button"
                  accessibilityLabel="Send comment"
                >
                  <Ionicons name="send" size={14} color="#FFFFFF" />
                </Pressable>
              </View>
            </BottomSheetView>
          </BottomSheet>
        ) : null}
      </View>
    );
  };

  return renderFeedContent();
}
