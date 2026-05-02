import { useCallback, useEffect, useMemo, useState } from 'react';
import { COMMUNITY_CATEGORIES, INITIAL_DISCOVER_COMMUNITIES, INITIAL_MY_COMMUNITIES } from './constants';
import type { Community, CommunityCategory, CommunityVisibility } from './types';
import { supabase } from '../../lib/supabase';

export function useCommunities() {
  const [friendsMenuOpen, setFriendsMenuOpen] = useState(false);
  const [drawerMounted, setDrawerMounted] = useState(false);
  const [myCommunities, setMyCommunities] = useState<Community[]>(INITIAL_MY_COMMUNITIES);
  const [discoverCommunities, setDiscoverCommunities] = useState<Community[]>(INITIAL_DISCOVER_COMMUNITIES);
  const [activeCommunityId, setActiveCommunityId] = useState<string | null>(null);
  const [showCreateCommunityModal, setShowCreateCommunityModal] = useState(false);
  const [createCommunityStep, setCreateCommunityStep] = useState(1);
  const [newCommunityCategory, setNewCommunityCategory] = useState<CommunityCategory>(COMMUNITY_CATEGORIES[0]);
  const [newCommunityVisibility, setNewCommunityVisibility] = useState<CommunityVisibility>('public');
  const [newCommunityName, setNewCommunityName] = useState('');
  const [newCommunityDescription, setNewCommunityDescription] = useState('');

  const loadCommunities = useCallback(async () => {
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) {
      setMyCommunities([]);
      setDiscoverCommunities([]);
      return;
    }

    const [{ data: communitiesData, error: communitiesError }, { data: membershipsData, error: membershipsError }] =
      await Promise.all([
        supabase
          .from('communities')
          .select('id,name,category,visibility,description,members_count,avatar_url,banner_url,owner_id')
          .order('created_at', { ascending: false }),
        supabase.from('community_members').select('community_id').eq('user_id', user.id),
      ]);

    if (communitiesError) {
      if ((communitiesError as any).code === '42P17') {
        console.error(
          'Failed to load communities: infinite recursion in RLS policy for community_members. Fix RLS policies in Supabase and retry.',
          communitiesError,
        );
      }
      console.error('Failed to load communities (full):', communitiesError);
      setMyCommunities([]);
      setDiscoverCommunities([]);
      return;
    }
    if (membershipsError) {
      console.error('Failed to load memberships (full):', membershipsError);
    }

    const joinedSet = new Set<string>(
      ((membershipsData ?? []) as Array<{ community_id: string }>).map((row) => row.community_id),
    );
    const rows = (communitiesData ?? []) as Array<Record<string, any>>;
    const mapped: Community[] = rows.map((row) => {
      const joined = joinedSet.has(String(row.id)) || String(row.owner_id ?? '') === user.id;
      return {
        id: String(row.id),
        name: String(row.name ?? ''),
        category: (String(row.category ?? COMMUNITY_CATEGORIES[0]) as CommunityCategory) || COMMUNITY_CATEGORIES[0],
        visibility: (String(row.visibility ?? 'public') as CommunityVisibility) || 'public',
        description: String(row.description ?? ''),
        memberCount: Number(row.members_count ?? 0) || 0,
        joined,
        avatarUri: String(row.avatar_url ?? '').trim(),
        bannerUri: String(row.banner_url ?? '').trim(),
      };
    });

    setMyCommunities(mapped.filter((x) => x.joined));
    setDiscoverCommunities(mapped.filter((x) => !x.joined));
  }, []);

  useEffect(() => {
    loadCommunities();
  }, [loadCommunities]);

  useEffect(() => {
    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, session) => {
      if (session?.user) {
        loadCommunities();
      }
    });
    return () => {
      subscription.unsubscribe();
    };
  }, [loadCommunities]);

  const allCommunities = useMemo(
    () => [...myCommunities, ...discoverCommunities],
    [discoverCommunities, myCommunities],
  );

  useEffect(() => {
    if (!activeCommunityId) return;
    if (allCommunities.some((community) => community.id === activeCommunityId)) return;
    setActiveCommunityId(null);
  }, [activeCommunityId, allCommunities]);

  const activeCommunity = useMemo(
    () => allCommunities.find((community) => community.id === activeCommunityId) ?? null,
    [activeCommunityId, allCommunities],
  );

  const openCommunitiesDrawer = useCallback(() => {
    setFriendsMenuOpen(true);
  }, []);

  const closeCommunitiesDrawer = useCallback(() => {
    setFriendsMenuOpen(false);
  }, []);

  const resetCreateCommunityForm = useCallback(() => {
    setCreateCommunityStep(1);
    setNewCommunityCategory(COMMUNITY_CATEGORIES[0]);
    setNewCommunityVisibility('public');
    setNewCommunityName('');
    setNewCommunityDescription('');
  }, []);

  const openCreateCommunityModal = useCallback(() => {
    setShowCreateCommunityModal(true);
  }, []);

  const closeCreateCommunityModal = useCallback(() => {
    setShowCreateCommunityModal(false);
    resetCreateCommunityForm();
  }, [resetCreateCommunityForm]);

  const selectCommunity = useCallback((communityId: string) => {
    setActiveCommunityId(communityId);
    setFriendsMenuOpen(false);
  }, []);

  const goToAllCommunities = useCallback(() => {
    setActiveCommunityId(null);
  }, []);

  const leaveActiveCommunity = useCallback(() => {
    if (!activeCommunityId) return;
    supabase.auth
      .getUser()
      .then(({ data: { user } }) => {
        if (!user) return null;
        return supabase
          .from('community_members')
          .delete()
          .eq('community_id', activeCommunityId)
          .eq('user_id', user.id);
      })
      .then((res: any) => {
        if (res?.error) console.error('Failed to leave community (full):', res.error);
        return loadCommunities();
      })
      .catch((err) => console.error('Failed to leave community (exception):', err));
  }, [activeCommunityId, loadCommunities]);

  const joinDiscoveredCommunity = useCallback((community: Community) => {
    supabase.auth
      .getUser()
      .then(({ data: { user } }) => {
        if (!user) return null;
        return supabase.from('community_members').upsert(
          {
            community_id: community.id,
            user_id: user.id,
            role: 'member',
          },
          { onConflict: 'community_id,user_id' },
        );
      })
      .then((res: any) => {
        if (res?.error) console.error('Failed to join community (full):', res.error);
        setActiveCommunityId(community.id);
        setFriendsMenuOpen(false);
        return loadCommunities();
      })
      .catch((err) => console.error('Failed to join community (exception):', err));
  }, [loadCommunities]);

  const joinActiveCommunity = useCallback(() => {
    if (!activeCommunityId) return;
    supabase.auth
      .getUser()
      .then(({ data: { user } }) => {
        if (!user) return null;
        return supabase.from('community_members').upsert(
          {
            community_id: activeCommunityId,
            user_id: user.id,
            role: 'member',
          },
          { onConflict: 'community_id,user_id' },
        );
      })
      .then((res: any) => {
        if (res?.error) console.error('Failed to join active community (full):', res.error);
        return loadCommunities();
      })
      .catch((err) => console.error('Failed to join active community (exception):', err));
  }, [activeCommunityId, loadCommunities]);

  const createCommunity = useCallback(() => {
    const normalizedName = newCommunityName.trim();
    if (!normalizedName) return;
    const communityId = normalizedName
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/(^-|-$)/g, '');
    if (!communityId) return;
    supabase.auth
      .getUser()
      .then(async ({ data: { user } }) => {
        if (!user) return null;
        const slugBase = communityId || `community-${Date.now()}`;
        const { data, error } = await supabase
          .from('communities')
          .insert({
            owner_id: user.id,
            name: normalizedName,
            slug: `${slugBase}-${Date.now()}`,
            category: newCommunityCategory,
            visibility: newCommunityVisibility,
            description: newCommunityDescription.trim() || '',
            members_count: 1,
          })
          .select('id')
          .single();
        if (error || !data?.id) {
          console.error('Failed to create community (full):', error);
          return null;
        }
        await supabase.from('community_members').upsert(
          {
            community_id: data.id,
            user_id: user.id,
            role: 'owner',
          },
          { onConflict: 'community_id,user_id' },
        );
        return data.id as string;
      })
      .then((newId) => {
        if (!newId) return;
        setActiveCommunityId(newId);
        setShowCreateCommunityModal(false);
        setFriendsMenuOpen(false);
        resetCreateCommunityForm();
        loadCommunities();
      })
      .catch((err) => console.error('Failed to create community (exception):', err));
  }, [
    loadCommunities,
    newCommunityCategory,
    newCommunityDescription,
    newCommunityName,
    newCommunityVisibility,
    resetCreateCommunityForm,
  ]);

  return {
    COMMUNITY_CATEGORIES,
    friendsMenuOpen,
    setFriendsMenuOpen,
    drawerMounted,
    setDrawerMounted,
    myCommunities,
    discoverCommunities,
    activeCommunityId,
    activeCommunity,
    allCommunities,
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
  };
}
