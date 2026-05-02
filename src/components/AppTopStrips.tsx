import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { useEffect, useRef } from 'react';
import { Animated, Image, Pressable, Text, TextInput, View } from 'react-native';
import type { InboxChatFilter, InboxSubTab } from '../features/inbox/types';
import type { OperationsSubTab } from '../features/operations/types';

type SharedProps = {
  styles: Record<string, any>;
  openFriendsDrawer: () => void;
};

export function HomeTopStrip({
  styles,
  surfaceBg = '#EEF2FF',
  openFriendsDrawer,
  openCircleHub,
  friendSearch,
  setFriendSearch,
  homeLogo,
}: SharedProps & {
  /** Matches app shell so the strip does not sit on a different color layer. */
  surfaceBg?: string;
  openCircleHub: () => void;
  friendSearch: string;
  setFriendSearch: (value: string) => void;
  homeLogo: any;
}) {
  return (
    <View style={[styles.appTopStrip, { backgroundColor: surfaceBg }]}>
      <View style={[styles.appTopRow, styles.homeTopRow]}>
        <Pressable
          style={styles.appTopIconBtn}
          onPress={openFriendsDrawer}
          accessibilityLabel="Open communities"
        >
          <Ionicons name="menu" size={18} color="#0F172A" />
        </Pressable>
        <LinearGradient
          colors={['rgba(59,130,246,0.55)', 'rgba(56,189,248,0.3)', 'rgba(59,130,246,0.55)']}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 1 }}
          style={styles.homeSearchGlow}
        >
          <View style={styles.homeSearchInner}>
            <View style={styles.homeSearchLogoFrame}>
              <View style={styles.homeSearchLogoWrap}>
                <Image source={homeLogo} style={styles.homeSearchLogo} resizeMode="contain" />
              </View>
            </View>
            <TextInput
              value={friendSearch}
              onChangeText={setFriendSearch}
              placeholder="Search friends and posts..."
              placeholderTextColor="#94A3B8"
              style={styles.appTopSearchInput}
            />
            <Ionicons name="search" size={15} color="#64748B" />
          </View>
        </LinearGradient>
        <Pressable
          style={[styles.appTopIconBtn, styles.homeTopFriendsBtn]}
          onPress={openCircleHub}
          accessibilityLabel="Open network"
        >
          <Ionicons name="people-outline" size={18} color="#0F172A" />
        </Pressable>
      </View>
    </View>
  );
}

export function InboxTopStrip({
  styles,
  openFriendsDrawer,
  inboxSubTab,
  setInboxSubTab,
  inboxSearch,
  setInboxSearch,
  inboxChatFilter,
  onPressShowProfessionals,
  onPressShowVendors,
}: SharedProps & {
  inboxSubTab: InboxSubTab;
  setInboxSubTab: (tab: InboxSubTab) => void;
  inboxSearch: string;
  setInboxSearch: (value: string) => void;
  /** RE professionals (briefcase) vs vendors / trades (tools). */
  inboxChatFilter: InboxChatFilter;
  onPressShowProfessionals: () => void;
  onPressShowVendors: () => void;
}) {
  return (
    <View style={styles.inboxTopShell}>
      <View style={[styles.appTopRow, styles.inboxAppTopRow]}>
        <Pressable
          style={styles.appTopIconBtn}
          onPress={openFriendsDrawer}
          accessibilityLabel="Open communities"
        >
          <Ionicons name="menu" size={18} color="#0F172A" />
        </Pressable>
        <View style={styles.appTopTitleSlot}>
          <Text style={[styles.appTopTitle, styles.inboxTopTitleSexy]}>Inbox</Text>
        </View>
        <View style={styles.appTopIconSpacer} />
      </View>
      <View style={styles.inboxSegmentTiedWrap}>
        <View style={styles.inboxSegmentRail}>
          <Pressable
            onPress={() => setInboxSubTab('notifications')}
            style={[styles.inboxSegmentBtn, inboxSubTab === 'notifications' && styles.inboxSegmentBtnActive]}
            accessibilityRole="tab"
            accessibilityState={{ selected: inboxSubTab === 'notifications' }}
          >
            <Text
              style={[
                styles.inboxSegmentLabel,
                inboxSubTab === 'notifications' && styles.inboxSegmentLabelActive,
              ]}
            >
              Notifications
            </Text>
          </Pressable>
          <Pressable
            onPress={() => setInboxSubTab('chat')}
            style={[styles.inboxSegmentBtn, inboxSubTab === 'chat' && styles.inboxSegmentBtnActive]}
            accessibilityRole="tab"
            accessibilityState={{ selected: inboxSubTab === 'chat' }}
          >
            <Text
              style={[styles.inboxSegmentLabel, inboxSubTab === 'chat' && styles.inboxSegmentLabelActive]}
            >
              Chat
            </Text>
          </Pressable>
        </View>
      </View>
      {inboxSubTab === 'chat' && (
        <View style={styles.inboxToolbarRow}>
          <View style={styles.inboxSearchField}>
            <Ionicons name="search" size={16} color="#94A3B8" />
            <TextInput
              value={inboxSearch}
              onChangeText={setInboxSearch}
              placeholder="Search people & messages"
              placeholderTextColor="#94A3B8"
              style={styles.inboxTopSearchInput}
              returnKeyType="search"
              clearButtonMode="while-editing"
            />
          </View>
          <Pressable
            style={({ pressed }) => [
              styles.inboxToolRoundBtn,
              inboxChatFilter === 'professionals' && styles.inboxToolRoundBtnActive,
              pressed && { opacity: 0.9 },
            ]}
            onPress={onPressShowProfessionals}
            accessibilityRole="button"
            accessibilityLabel="Chats with real estate professionals and colleagues"
          >
            <Ionicons
              name="briefcase-outline"
              size={20}
              color={inboxChatFilter === 'professionals' ? '#1D4ED8' : '#334155'}
            />
          </Pressable>
          <Pressable
            style={({ pressed }) => [
              styles.inboxToolRoundBtn,
              inboxChatFilter === 'vendors' && styles.inboxToolRoundBtnActive,
              pressed && { opacity: 0.9 },
            ]}
            onPress={onPressShowVendors}
            accessibilityRole="button"
            accessibilityLabel="Chats with vendors and trade partners"
          >
            <Ionicons
              name="construct-outline"
              size={20}
              color={inboxChatFilter === 'vendors' ? '#1D4ED8' : '#334155'}
            />
          </Pressable>
        </View>
      )}
    </View>
  );
}

export function OperationsTopStrip({
  styles,
  openFriendsDrawer,
  operationsSubTab,
  setOperationsSubTab,
  operationsSearch,
  setOperationsSearch,
  filterLabel,
  onPressFilter,
  isSelectionMode,
  selectedCount,
  onCancelSelection,
  onDeleteSelection,
}: SharedProps & {
  operationsSubTab: OperationsSubTab;
  setOperationsSubTab: (tab: OperationsSubTab) => void;
  operationsSearch: string;
  setOperationsSearch: (value: string) => void;
  filterLabel: string;
  onPressFilter: () => void;
  isSelectionMode: boolean;
  selectedCount: number;
  onCancelSelection: () => void;
  onDeleteSelection: () => void;
}) {
  const selectionAnim = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    Animated.timing(selectionAnim, {
      toValue: isSelectionMode ? 1 : 0,
      duration: 180,
      useNativeDriver: true,
    }).start();
  }, [isSelectionMode, selectionAnim]);

  return (
    <View style={styles.opsTopShell}>
      <View style={[styles.appTopRow, styles.opsAppTopRow]}>
        <Pressable
          style={styles.appTopIconBtn}
          onPress={openFriendsDrawer}
          accessibilityLabel="Open communities"
        >
          <Ionicons name="menu" size={18} color="#0F172A" />
        </Pressable>
        <View style={styles.appTopTitleSlot}>
          <Text style={[styles.appTopTitle, styles.opsTopTitleSexy]}>Operations</Text>
        </View>
        <View style={styles.appTopIconSpacer} />
      </View>
      <View style={styles.opsSegmentTiedWrap}>
        <View style={styles.opsSegmentRail}>
          <Pressable
            onPress={() => setOperationsSubTab('properties')}
            style={[styles.inboxSegmentBtn, operationsSubTab === 'properties' && styles.inboxSegmentBtnActive]}
            accessibilityRole="tab"
            accessibilityState={{ selected: operationsSubTab === 'properties' }}
          >
            <Text
              style={[
                styles.inboxSegmentLabel,
                operationsSubTab === 'properties' && styles.inboxSegmentLabelActive,
              ]}
            >
              Properties
            </Text>
          </Pressable>
          <Pressable
            onPress={() => setOperationsSubTab('requests')}
            style={[styles.inboxSegmentBtn, operationsSubTab === 'requests' && styles.inboxSegmentBtnActive]}
            accessibilityRole="tab"
            accessibilityState={{ selected: operationsSubTab === 'requests' }}
          >
            <Text
              style={[
                styles.inboxSegmentLabel,
                operationsSubTab === 'requests' && styles.inboxSegmentLabelActive,
              ]}
            >
              Requests
            </Text>
          </Pressable>
        </View>
      </View>
      <Animated.View
        style={{
          opacity: selectionAnim.interpolate({ inputRange: [0, 1], outputRange: [1, 1] }),
          transform: [
            {
              translateY: selectionAnim.interpolate({ inputRange: [0, 1], outputRange: [0, 0] }),
            },
          ],
        }}
      >
        {isSelectionMode ? (
          <View style={styles.opsPropertyTopActions}>
            <View style={[styles.opsPropertySearchWrap, { marginTop: 0, flex: 1 }]}>
              <Text style={[styles.opsSectionTitle, { fontSize: 15 }]}>{`${selectedCount} selected`}</Text>
            </View>
            <Pressable
              style={({ pressed }) => [styles.opsFilterButton, pressed && { opacity: 0.85 }]}
              onPress={onCancelSelection}
              accessibilityRole="button"
              accessibilityLabel="Cancel selection mode"
            >
              <Text style={styles.opsFilterButtonText}>Cancel</Text>
            </Pressable>
            <Pressable
              style={({ pressed }) => [
                styles.opsFilterButton,
                { borderColor: '#FCA5A5', backgroundColor: '#FEF2F2' },
                pressed && { opacity: 0.85 },
              ]}
              onPress={onDeleteSelection}
              accessibilityRole="button"
              accessibilityLabel="Delete selected properties"
            >
              <Text style={[styles.opsFilterButtonText, { color: '#B91C1C' }]}>Delete</Text>
            </Pressable>
          </View>
        ) : (
          <View style={styles.opsPropertyTopActions}>
            <View style={[styles.opsPropertySearchWrap, { marginTop: 0, flex: 1 }]}>
              <Ionicons name="search" size={15} color="#64748B" />
              <TextInput
                value={operationsSearch}
                onChangeText={setOperationsSearch}
                placeholder={
                  operationsSubTab === 'properties' ? 'Search properties...' : 'Search requests...'
                }
                placeholderTextColor="#94A3B8"
                style={styles.opsPropertySearchInput}
                accessibilityLabel={
                  operationsSubTab === 'properties' ? 'Search properties' : 'Search requests'
                }
              />
            </View>
            <Pressable
              style={({ pressed }) => [styles.opsFilterButton, pressed && { opacity: 0.85 }]}
              onPress={onPressFilter}
              accessibilityRole="button"
              accessibilityLabel={
                operationsSubTab === 'properties'
                  ? 'Filter properties by region'
                  : 'Filter requests by status'
              }
            >
              <Ionicons name="options-outline" size={14} color="#334155" />
              <Text style={styles.opsFilterButtonText}>{filterLabel}</Text>
            </Pressable>
          </View>
        )}
      </Animated.View>
    </View>
  );
}
