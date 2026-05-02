import { Ionicons } from '@expo/vector-icons';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Animated,
  Image,
  KeyboardAvoidingView,
  Modal,
  Platform,
  ScrollView,
  RefreshControl,
  Text,
  TextInput,
  View,
} from 'react-native';
import type { InboxChatFilter, InboxSubTab } from './types';
import { Pressable } from 'react-native';
import { SwipeBackShell } from '../../components/SwipeBackShell';
import { supabase } from '../../lib/supabase';

type ChatListRow = {
  id: string;
  otherUserId: string;
  name: string;
  handle: string;
  preview: string;
  time: string;
  unread: number;
  kind: 'professional' | 'vendor';
};

type InboxPanelProps = {
  styles: Record<string, any>;
  inboxSubTab: InboxSubTab;
  setInboxSubTab: (tab: InboxSubTab) => void;
  inboxSearch: string;
  inboxChatFilter: InboxChatFilter;
  ContentCard: (props: { children: React.ReactNode }) => React.ReactNode;
  /** When set (e.g. from Circle “Message”), opens this thread then clears via callback. */
  openChatRequest?: { name: string; nonce: number } | null;
  onConsumedOpenChatRequest?: () => void;
  onHasUnreadNotificationsChange?: (hasUnread: boolean) => void;
};

type ChatMsg = { text: string; me?: boolean; time: string };
type NotificationFilter = 'all' | 'peopleYouFollow' | 'comments' | 'follows' | 'tagsMentions';
type DbMessage = {
  id: string;
  sender_id: string;
  recipient_id: string;
  body: string | null;
  created_at: string;
  read_at: string | null;
};

type DbProfile = {
  id: string;
  full_name: string | null;
  username: string | null;
  role: string | null;
};

const formatRelativeTime = (iso: string) => {
  const ts = new Date(iso).getTime();
  if (Number.isNaN(ts)) return '';
  const diffMs = Date.now() - ts;
  const min = Math.floor(diffMs / 60000);
  if (min < 1) return 'now';
  if (min < 60) return `${min}m`;
  const hr = Math.floor(min / 60);
  if (hr < 24) return `${hr}h`;
  const day = Math.floor(hr / 24);
  if (day < 7) return `${day}d`;
  return new Date(iso).toLocaleDateString();
};

export function InboxPanel({
  styles,
  inboxSubTab,
  setInboxSubTab,
  inboxSearch,
  inboxChatFilter,
  ContentCard,
  openChatRequest,
  onConsumedOpenChatRequest,
  onHasUnreadNotificationsChange,
}: InboxPanelProps) {
  const [activeChatUserId, setActiveChatUserId] = useState<string | null>(null);
  const [showWelcomeModal, setShowWelcomeModal] = useState(false);
  const [welcomeFirstName, setWelcomeFirstName] = useState('there');
  const [welcomeUnread, setWelcomeUnread] = useState(true);
  const [notificationFilter, setNotificationFilter] = useState<NotificationFilter>('all');
  const [chatDraft, setChatDraft] = useState('');
  const [chats, setChats] = useState<ChatListRow[]>([]);
  const [messageMap, setMessageMap] = useState<Record<string, ChatMsg[]>>({});
  const [isInboxRefreshing, setIsInboxRefreshing] = useState(false);
  const threadScrollRef = useRef<ScrollView>(null);
  const inboxTransition = useRef(new Animated.Value(1)).current;
  const prevInboxTab = useRef<InboxSubTab>(inboxSubTab);
  const filteredChats = useMemo(() => {
    const t = inboxSearch.trim().toLowerCase();
    const byKind = chats.filter((c) => (inboxChatFilter === 'professionals' ? c.kind === 'professional' : c.kind === 'vendor'));
    if (!t) return byKind;
    return byKind.filter((c) => c.name.toLowerCase().includes(t) || c.preview.toLowerCase().includes(t) || c.handle.toLowerCase().includes(t));
  }, [chats, inboxSearch, inboxChatFilter]);
  const welcomeTitle = 'Welcome to SterlingHollow - Let’s Build Something Great Together';
  const welcomePreview = 'Hi [First Name], welcome to SterlingHollow — the platform built exclusively for serious real estate professionals.';
  const notificationFilterBubbles: ReadonlyArray<{ id: NotificationFilter; label: string }> = [
    { id: 'all', label: 'All' },
    { id: 'peopleYouFollow', label: 'People You Follow' },
    { id: 'comments', label: 'Comments' },
    { id: 'follows', label: 'Follows' },
    { id: 'tagsMentions', label: 'Tags & Mentions' },
  ];
  const showWelcomeCard = useMemo(() => {
    const t = inboxSearch.trim().toLowerCase();
    if (!t) return true;
    return welcomeTitle.toLowerCase().includes(t) || welcomePreview.toLowerCase().includes(t);
  }, [inboxSearch]);
  const showNotificationWelcomeCard = showWelcomeCard && (notificationFilter === 'all' || notificationFilter === 'peopleYouFollow');
  useEffect(() => {
    onHasUnreadNotificationsChange?.(welcomeUnread);
  }, [welcomeUnread, onHasUnreadNotificationsChange]);
  useEffect(() => {
    let cancelled = false;
    const loadFirstName = async () => {
      const userRes = await supabase.auth.getUser();
      if (cancelled) return;
      const raw =
        (userRes.data.user?.user_metadata?.first_name as string | undefined) ||
        (userRes.data.user?.user_metadata?.full_name as string | undefined) ||
        '';
      const first = raw.trim().split(/\s+/)[0];
      if (first) setWelcomeFirstName(first);
    };
    loadFirstName();
    return () => {
      cancelled = true;
    };
  }, []);
  useEffect(() => {
    if (prevInboxTab.current !== inboxSubTab) {
      prevInboxTab.current = inboxSubTab;
      inboxTransition.setValue(0);
      Animated.timing(inboxTransition, {
        toValue: 1,
        duration: 220,
        useNativeDriver: true,
      }).start();
    }
  }, [inboxSubTab, inboxTransition]);

  const openChat = (otherUserId: string) => {
    setActiveChatUserId(otherUserId);
    setChatDraft('');
  };

  const messages: ChatMsg[] = useMemo(
    () => (activeChatUserId ? messageMap[activeChatUserId] || [] : []),
    [activeChatUserId, messageMap],
  );

  useEffect(() => {
    if (openChatRequest == null) return;
    const { name } = openChatRequest;
    const found = chats.find((c) => c.name === name);
    if (found) {
      setActiveChatUserId(found.otherUserId);
      setChatDraft('');
    }
    onConsumedOpenChatRequest?.();
  }, [openChatRequest, onConsumedOpenChatRequest, chats]);

  const loadChats = useCallback(async () => {
      const userRes = await supabase.auth.getUser();
      const userId = userRes.data.user?.id;
      if (!userId) {
        setChats([]);
        setMessageMap({});
        return;
      }
      const msgRes = await supabase
        .from('messages')
        .select('id,sender_id,recipient_id,body,created_at,read_at')
        .or(`sender_id.eq.${userId},recipient_id.eq.${userId}`)
        .order('created_at', { ascending: false });
      if (msgRes.error) {
        setChats([]);
        setMessageMap({});
        return;
      }
      const messagesDb = (msgRes.data ?? []) as DbMessage[];
      const grouped = new Map<string, DbMessage[]>();
      for (const m of messagesDb) {
        const otherId = m.sender_id === userId ? m.recipient_id : m.sender_id;
        if (!otherId) continue;
        const arr = grouped.get(otherId) ?? [];
        arr.push(m);
        grouped.set(otherId, arr);
      }
      const otherIds = Array.from(grouped.keys());
      let profilesById: Record<string, DbProfile> = {};
      if (otherIds.length > 0) {
        const profilesRes = await supabase
          .from('profiles')
          .select('id,full_name,username,role')
          .in('id', otherIds);
        if (!profilesRes.error) {
          profilesById = Object.fromEntries(((profilesRes.data ?? []) as DbProfile[]).map((p) => [p.id, p]));
        }
      }
      const nextRows: ChatListRow[] = [];
      const nextMap: Record<string, ChatMsg[]> = {};
      for (const [otherId, list] of grouped.entries()) {
        const sortedAsc = [...list].sort((a, b) => new Date(a.created_at).getTime() - new Date(b.created_at).getTime());
        const last = sortedAsc[sortedAsc.length - 1]!;
        const profile = profilesById[otherId];
        const name = (profile?.full_name || '').trim() || (profile?.username ? `@${profile.username}` : 'Member');
        const handle = profile?.username ? `@${profile.username}` : '';
        const role = (profile?.role || '').toLowerCase();
        const kind: ChatListRow['kind'] = role.includes('vendor') || role.includes('contractor') ? 'vendor' : 'professional';
        const unread = sortedAsc.filter((m) => m.recipient_id === userId && !m.read_at).length;
        nextRows.push({
          id: `${userId}:${otherId}`,
          otherUserId: otherId,
          name,
          handle,
          preview: (last.body || '').trim() || 'New message',
          time: formatRelativeTime(last.created_at),
          unread,
          kind,
        });
        nextMap[otherId] = sortedAsc.map((m) => ({
          text: m.body || '',
          me: m.sender_id === userId,
          time: formatRelativeTime(m.created_at),
        }));
      }
      nextRows.sort((a, b) => {
        const aTs = grouped.get(a.otherUserId)?.[0]?.created_at || '';
        const bTs = grouped.get(b.otherUserId)?.[0]?.created_at || '';
        return new Date(bTs).getTime() - new Date(aTs).getTime();
      });
      setChats(nextRows);
      setMessageMap(nextMap);
  }, []);
  useEffect(() => {
    loadChats();
  }, [loadChats]);
  const handleInboxRefresh = useCallback(async () => {
    if (isInboxRefreshing) return;
    setIsInboxRefreshing(true);
    try {
      await loadChats();
    } finally {
      setIsInboxRefreshing(false);
    }
  }, [isInboxRefreshing, loadChats]);

  const sendDraft = () => {
    const t = chatDraft.trim();
    if (!t || !activeChatUserId) return;
    void (async () => {
      const userRes = await supabase.auth.getUser();
      const userId = userRes.data.user?.id;
      if (!userId) return;
      const insertRes = await supabase.from('messages').insert({
        sender_id: userId,
        recipient_id: activeChatUserId,
        body: t,
      });
      if (!insertRes.error) {
        const now = formatRelativeTime(new Date().toISOString());
        setMessageMap((prev) => ({
          ...prev,
          [activeChatUserId]: [...(prev[activeChatUserId] || []), { text: t, me: true, time: now }],
        }));
        setChatDraft('');
      }
    })();
  };
  const activeChatRow = useMemo(
    () => (activeChatUserId ? chats.find((c) => c.otherUserId === activeChatUserId) : undefined),
    [activeChatUserId, chats],
  );

  return (
    <View style={{ flex: 1, minHeight: 0, marginHorizontal: -14 }}>
      <ScrollView
        style={{ flex: 1 }}
        contentContainerStyle={styles.inboxListScrollContent}
        keyboardShouldPersistTaps="handled"
        bounces={Platform.OS === 'ios'}
        alwaysBounceVertical={Platform.OS === 'ios'}
        overScrollMode={Platform.OS === 'android' ? 'never' : 'auto'}
        scrollEventThrottle={16}
        showsVerticalScrollIndicator
        refreshControl={
          Platform.OS === 'ios' ? (
            <RefreshControl refreshing={isInboxRefreshing} onRefresh={handleInboxRefresh} />
          ) : undefined
        }
      >
        <Animated.View
          style={{
            flex: 1,
            opacity: inboxTransition.interpolate({
              inputRange: [0, 1],
              outputRange: [0.2, 1],
            }),
          }}
        >
        {inboxSubTab === 'notifications' ? (
        <>
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            style={{ flexGrow: 0 }}
            contentContainerStyle={[styles.opsPropertyBubbleRow, { alignItems: 'center', paddingVertical: 2 }]}
          >
            {notificationFilterBubbles.map((bubble) => {
              const selected = notificationFilter === bubble.id;
              return (
                <Pressable
                  key={bubble.id}
                  style={[styles.opsPropertyBubble, selected && styles.opsPropertyBubbleActive]}
                  onPress={() => setNotificationFilter(bubble.id)}
                >
                  <Text style={[styles.opsPropertyBubbleText, selected && styles.opsPropertyBubbleTextActive]}>
                    {bubble.label}
                  </Text>
                </Pressable>
              );
            })}
          </ScrollView>
          {showNotificationWelcomeCard ? (
            <ContentCard style={styles.inboxWelcomeNotifCard}>
              <Pressable
                style={({ pressed }) => [styles.inboxWelcomeNotifRow, pressed && { opacity: 0.92 }]}
                onPress={() => {
                  setWelcomeUnread(false);
                  setShowWelcomeModal(true);
                }}
              >
                <Image
                  source={require('../../../assets/shlogoicononly.png')}
                  style={styles.inboxWelcomeNotifPfp}
                  accessibilityLabel="SterlingHollow team"
                />
                <View style={styles.inboxChatBody}>
                  <Text style={styles.inboxWelcomeNotifTitle} numberOfLines={2}>
                    {welcomeTitle}
                  </Text>
                  <Text style={styles.inboxWelcomeNotifBody} numberOfLines={3}>
                    {welcomePreview.replace('[First Name]', welcomeFirstName)}
                  </Text>
                  <Text style={styles.inboxWelcomeNotifTime}>Now</Text>
                </View>
              </Pressable>
            </ContentCard>
          ) : (
            <ContentCard>
              <Text style={styles.mutedText}>No notifications match this filter.</Text>
            </ContentCard>
          )}
        </>
      ) : (
        <>
          {filteredChats.length === 0 ? (
            <ContentCard>
              {inboxSearch.trim() ? (
                <Text style={styles.mutedText}>No results match your search.</Text>
              ) : (
                <>
                  <Text style={styles.cardTitle}>You don't have any messages yet</Text>
                  <Text style={styles.mutedText}>
                    After you get messages they will appear here, you can click other member profiles and start
                    conversations
                  </Text>
                </>
              )}
            </ContentCard>
          ) : null}
          {filteredChats.map((chat) => {
            const { name, preview, time, unread } = chat;
            return (
            <ContentCard key={name}>
              <Pressable
                style={({ pressed }) => [styles.inboxChatRow, pressed && { opacity: 0.92 }]}
                onPress={() => openChat(chat.otherUserId)}
              >
                <View style={styles.inboxChatAvatar}>
                  <Text style={styles.inboxChatAvatarText}>
                    {String(name)
                      .split(' ')
                      .map((w) => w[0])
                      .join('')
                      .slice(0, 2)}
                  </Text>
                </View>
                <View style={styles.inboxChatBody}>
                  <View style={styles.rowBetween}>
                    <View style={styles.inboxChatNameWithBadge}>
                      <Text style={styles.inboxChatName}>{name}</Text>
                    </View>
                    <Text style={styles.inboxNotifTime}>{time}</Text>
                  </View>
                  <Text style={styles.inboxNotifPreview} numberOfLines={2}>
                    {preview}
                  </Text>
                  {chat.handle ? <Text style={styles.inboxChatListRequestHint} numberOfLines={1}>{chat.handle}</Text> : null}
                </View>
                {unread > 0 ? (
                  <View style={styles.inboxChatBadge}>
                    <Text style={styles.inboxChatBadgeText}>{unread}</Text>
                  </View>
                ) : (
                  <View style={styles.inboxUnreadSpacer} />
                )}
              </Pressable>
            </ContentCard>
            );
          })}
        </>
        )}
        </Animated.View>
      </ScrollView>
      <Modal
        visible={Boolean(activeChatUserId)}
        animationType="none"
        onRequestClose={() => setActiveChatUserId(null)}
      >
        <SwipeBackShell
          openKey={activeChatUserId || 'chat-thread'}
          onClosed={() => setActiveChatUserId(null)}
          gestureMode="full"
          activationDx={5}
          directionRatio={0.9}
          closeDistanceRatio={0.14}
          closeVelocity={0.22}
        >
          <KeyboardAvoidingView
            style={{ flex: 1, backgroundColor: '#FFFFFF' }}
            behavior={Platform.OS === 'ios' ? 'padding' : undefined}
            keyboardVerticalOffset={Platform.OS === 'ios' ? 4 : 0}
          >
            <View
              style={[
                styles.inboxChatFullScreen,
                { paddingTop: (Platform.OS === 'ios' ? 56 : 20) + 10, flex: 1 },
              ]}
            >
              {activeChatRow && (
                <View style={styles.inboxChatHeaderWithProfile}>
              <View style={styles.inboxChatTopBarRow}>
                <View style={styles.inboxChatBackWithName}>
                  <Pressable
                    style={({ pressed }) => [styles.inboxChatBackIconBtn, pressed && { opacity: 0.7 }]}
                    onPress={() => setActiveChatUserId(null)}
                    hitSlop={12}
                    accessibilityRole="button"
                    accessibilityLabel="Back to chat list"
                  >
                    <Ionicons name="arrow-back" size={24} color="#0F172A" />
                  </Pressable>
                  <View style={styles.inboxChatTopNameSlot}>
                    <Text style={styles.inboxChatTopBarName} numberOfLines={1}>
                      {activeChatRow.name}
                    </Text>
                    {activeChatRow.handle ? <Text style={styles.inboxChatHandleText}>{activeChatRow.handle}</Text> : null}
                  </View>
                </View>
              </View>
                </View>
              )}
              <ScrollView
                ref={threadScrollRef}
                style={styles.inboxChatThread}
                contentContainerStyle={styles.inboxChatThreadContent}
                keyboardShouldPersistTaps="handled"
                bounces={false}
                overScrollMode="never"
                scrollEventThrottle={16}
                onContentSizeChange={() => threadScrollRef.current?.scrollToEnd({ animated: true })}
              >
                {messages.map((m, idx) => (
                  <View
                    key={`${m.time}-${idx}`}
                    style={[
                      styles.inboxChatBubble,
                      m.me ? styles.inboxChatBubbleMe : styles.inboxChatBubbleOther,
                    ]}
                  >
                    <Text style={[styles.inboxChatBubbleText, m.me && styles.inboxChatBubbleTextMe]}>
                      {m.text}
                    </Text>
                    <Text style={styles.inboxChatBubbleTime}>{m.time}</Text>
                  </View>
                ))}
              </ScrollView>
              <View style={styles.inboxComposerRow}>
                <TextInput
                  value={chatDraft}
                  onChangeText={setChatDraft}
                  multiline
                  textAlignVertical="top"
                  placeholder={
                    `Message ${activeChatRow?.name || ''}...`
                  }
                  placeholderTextColor="#94A3B8"
                  style={[styles.inboxComposerInput, { minHeight: 40, maxHeight: 120 }]}
                />
                <Pressable
                  style={({ pressed }) => [
                    styles.inboxComposerSend,
                    !chatDraft.trim() && { opacity: 0.5 },
                    pressed && { opacity: 0.85 },
                  ]}
                  onPress={sendDraft}
                  disabled={!chatDraft.trim()}
                  accessibilityLabel="Send message"
                >
                  <Ionicons name="send" size={15} color="#FFFFFF" />
                </Pressable>
              </View>
            </View>
          </KeyboardAvoidingView>
        </SwipeBackShell>
      </Modal>
      <Modal visible={showWelcomeModal} animationType="fade" transparent onRequestClose={() => setShowWelcomeModal(false)}>
        <Pressable
          style={{ flex: 1, backgroundColor: 'rgba(2,6,23,0.42)', justifyContent: 'center', paddingHorizontal: 18 }}
          onPress={() => setShowWelcomeModal(false)}
        >
          <Pressable
            onPress={() => {}}
            style={{
              backgroundColor: '#FFFFFF',
              borderRadius: 16,
              paddingHorizontal: 16,
              paddingVertical: 16,
              borderWidth: 1,
              borderColor: '#E2E8F0',
            }}
          >
            <Text style={[styles.cardTitle, { marginBottom: 8 }]}>{welcomeTitle}</Text>
            <Text style={[styles.mutedText, { marginBottom: 12 }]}>Hi {welcomeFirstName},</Text>
            <Text style={styles.mutedText}>
              Welcome to SterlingHollow — the platform built exclusively for serious real estate professionals. We’re
              glad you’re here.
              {'\n\n'}
              Our Community Standards
              {'\n'}
              SterlingHollow is a professional community focused on real connections, off-market opportunities, and
              meaningful collaboration. To keep the platform valuable for everyone, we have a few clear rules:
              {'\n\n'}
              Unrelated posts, spam, or scamful behavior will not be tolerated.
              {'\n'}
              We operate on a 3-strike policy. On your third strike, your account will be permanently banned.
              {'\n'}
              This space is reserved for professionals who are serious about real estate — whether you’re an agent,
              investor, property manager, or vendor.
              {'\n\n'}
              We built this platform for people who want to connect, collaborate, and grow — not for those looking to
              take advantage of others.
            </Text>
            <View style={{ alignItems: 'flex-end', marginTop: 14 }}>
              <Pressable
                onPress={() => setShowWelcomeModal(false)}
                style={({ pressed }) => [{ paddingHorizontal: 12, paddingVertical: 8 }, pressed && { opacity: 0.75 }]}
              >
                <Text style={{ color: '#1D4ED8', fontWeight: '700' }}>Close</Text>
              </Pressable>
            </View>
          </Pressable>
        </Pressable>
      </Modal>
    </View>
  );
}
