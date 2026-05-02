import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { useState } from 'react';
import { Image, Pressable, ScrollView, Text, View } from 'react-native';
import type { ReactNode } from 'react';
import { FeedMediaCarousel } from '../feed/FeedMediaCarousel';
import { FeedPostHeader, FeedStandardEngagement } from '../feed/FeedPanel';

export type MemberProfileRouteParams = {
  name: string;
  initials: string;
  meta: string;
};

type MemberProfileScreenProps = {
  styles: Record<string, any>;
  member: MemberProfileRouteParams;
  onGoBack: () => void;
  ContentCard: (props: { children: ReactNode; style?: any }) => ReactNode;
};

export function MemberProfileScreen({ styles, member, onGoBack, ContentCard }: MemberProfileScreenProps) {
  const [memberConnections, setMemberConnections] = useState<Record<string, boolean>>({});
  const activeMemberKey = member.name || '';
  const isActiveMemberConnected = activeMemberKey ? Boolean(memberConnections[activeMemberKey]) : false;

  return (
    <View style={[styles.memberProfileScreen, { flex: 1 }]}>
      <View style={styles.memberProfileHeader}>
        <Pressable
          style={({ pressed }) => [styles.memberBackIconBtn, pressed && { opacity: 0.75 }]}
          onPress={onGoBack}
          accessibilityLabel="Back"
        >
          <Ionicons name="arrow-back" size={22} color="#334155" />
        </Pressable>
      </View>
      <ScrollView contentContainerStyle={styles.memberProfileBody} keyboardShouldPersistTaps="handled">
        <View style={styles.profileHeroOuter}>
          <View style={styles.profileBannerCard}>
            <Image
              source={{ uri: 'https://picsum.photos/seed/memberbanner/1200/520' }}
              style={[styles.profileBannerImage, styles.memberBannerImageTall]}
              resizeMode="cover"
            />
            <LinearGradient
              pointerEvents="none"
              colors={['rgba(0,0,0,0)', 'rgba(0,0,0,0.28)', 'rgba(0,0,0,0.7)', '#000000']}
              style={styles.profileBannerGradient}
            />
            <View style={styles.profileHeroOverlay} pointerEvents="box-none">
              <View style={styles.profileHeroStack}>
                <View style={styles.profileAvatarLarge}>
                  <Text style={styles.profileAvatarLargeText}>{member.initials || 'SH'}</Text>
                </View>
                <View style={styles.memberNameRowInline}>
                  <Text style={[styles.profileHeroBannerName, styles.profileHeroNameBelow]}>{member.name || 'Member'}</Text>
                  <Ionicons name="checkmark-circle" size={15} color="#3B82F6" />
                </View>
                <Text style={[styles.profileHeroFollowers, styles.memberSoftHeadline]}>
                  {member.meta || 'Sterling Hollow Member'}
                </Text>
                <Text style={styles.memberHandleFollowers}>
                  @{(member.name || 'member').toLowerCase().replace(/[^a-z0-9]+/g, '')} · 2.4k followers
                </Text>
                <Pressable
                  style={[
                    styles.memberHeroAddFriendBtn,
                    isActiveMemberConnected && styles.memberHeroAddFriendBtnConnected,
                  ]}
                  onPress={() => {
                    if (!activeMemberKey) return;
                    setMemberConnections((prev) => ({ ...prev, [activeMemberKey]: true }));
                  }}
                >
                  <Text style={styles.memberHeroAddFriendBtnText}>
                    {isActiveMemberConnected ? 'Following' : 'Follow'}
                  </Text>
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
                      {(
                        [
                          { value: '5y', label: 'In Real Estate' },
                          { value: '4.5M', label: 'Sold' },
                          { value: '8', label: 'Posts' },
                        ] as const
                      ).map((row, i) => {
                        const col =
                          i === 0
                            ? {
                                cell: [styles.profileStatsCell, styles.profileStatsCellLeft],
                                valueAlign: styles.profileStatsValueAlignLeft,
                                labelAlign: styles.profileStatsLabelAlignLeft,
                              }
                            : i === 1
                              ? {
                                  cell: [styles.profileStatsCell, styles.profileStatsCellCenter],
                                  valueAlign: styles.profileStatsValueAlignCenter,
                                  labelAlign: styles.profileStatsLabelAlignCenter,
                                }
                              : {
                                  cell: [styles.profileStatsCell, styles.profileStatsCellRight],
                                  valueAlign: styles.profileStatsValueAlignRight,
                                  labelAlign: styles.profileStatsLabelAlignRight,
                                };
                        return (
                          <View key={row.label} style={{ flexDirection: 'row', alignItems: 'stretch', flex: 1 }}>
                            {i > 0 ? <View style={styles.profileStatsDivider} /> : null}
                            <View
                              style={col.cell}
                              accessible
                              accessibilityLabel={`${row.value}, ${row.label}`}
                            >
                              <Text style={[styles.profileStatsValue, col.valueAlign]} numberOfLines={1}>
                                {row.value}
                              </Text>
                              <Text style={[styles.profileStatsLabel, col.labelAlign]} numberOfLines={2}>
                                {row.label}
                              </Text>
                            </View>
                          </View>
                        );
                      })}
                    </View>
                  </LinearGradient>
                </View>
              </View>
            </View>
          </View>
        </View>

        <ContentCard style={[styles.profilePostsFirstCard, styles.memberPostOverlayCard]}>
          <FeedPostHeader
            styles={styles}
            initials={member.initials || 'SH'}
            name={member.name || 'Member'}
            meta={member.meta || 'Sterling Hollow Member'}
            time="Mar 14"
          />
          <Text style={styles.feedBody}>
            Closed a listing in 9 days with a fast kitchen refresh and better-than-market quote timing.
          </Text>
          <FeedMediaCarousel
            styles={styles}
            slides={[
              { uri: 'https://picsum.photos/seed/memberpost1/720/480', label: 'Member post image one' },
              { uri: 'https://picsum.photos/seed/memberpost1b/720/480', label: 'Member post image two' },
            ]}
          />
          <FeedStandardEngagement
            styles={styles}
            liked={false}
            onToggleLike={() => {}}
            likedCountLabel="124"
            unlikedCountLabel="123"
          />
        </ContentCard>

        <ContentCard style={styles.memberPostOverlayCard}>
          <FeedPostHeader
            styles={styles}
            initials={member.initials || 'SH'}
            name={member.name || 'Member'}
            meta={member.meta || 'Sterling Hollow Member'}
            time="Mar 8"
          />
          <Text style={styles.feedBody}>
            Turnover clean + paint completed under budget. Sharing final checklist and vendor timeline.
          </Text>
          <FeedStandardEngagement
            styles={styles}
            liked={false}
            onToggleLike={() => {}}
            likedCountLabel="89"
            unlikedCountLabel="88"
          />
        </ContentCard>
        <ContentCard style={styles.memberPostOverlayCard}>
          <FeedPostHeader
            styles={styles}
            initials={member.initials || 'SH'}
            name={member.name || 'Member'}
            meta={member.meta || 'Sterling Hollow Member'}
            time="Mar 2"
          />
          <Text style={styles.feedBody}>
            Looking for same-day electrician recommendations in Winter Park for a listing prep emergency.
          </Text>
          <FeedMediaCarousel
            styles={styles}
            slides={[
              { uri: 'https://picsum.photos/seed/memberpost3/720/480', label: 'Jobsite update one' },
              { uri: 'https://picsum.photos/seed/memberpost3b/720/480', label: 'Jobsite update two' },
            ]}
          />
          <FeedStandardEngagement
            styles={styles}
            liked={false}
            onToggleLike={() => {}}
            likedCountLabel="52"
            unlikedCountLabel="51"
          />
        </ContentCard>
        <View style={{ height: 20 }} />
      </ScrollView>
    </View>
  );
}
