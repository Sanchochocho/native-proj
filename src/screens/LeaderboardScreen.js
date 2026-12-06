import React, { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, Alert, Pressable, Text, View } from 'react-native';
import { useIsFocused, useNavigation } from '@react-navigation/native';
import { Card, GameButton, Pill, Screen, SectionTitle } from '../components/ui';
import { useGameStore } from '../store/gameStore';
import { getWorldLeaderboard, isWorldLeaderboardConfigured, isWorldLeaderboardJoined, joinWorldLeaderboard, leaveWorldLeaderboard } from '../services/WorldLeaderboardService';
import { COLORS } from '../utils/constants';

const BADGES = {
  WORLD_CHAMPION: { title: 'Чемпион мира', icon: '👑', color: COLORS.goldLight },
};

export default function LeaderboardScreen() {
  const navigation = useNavigation();
  const focused = useIsFocused();
  const profile = useGameStore((state) => state.profile);
  const club = useGameStore((state) => state.club);
  const [data, setData] = useState({ leaders: [], me: null, badges: [] });
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [joined, setJoined] = useState(false);
  const configured = isWorldLeaderboardConfigured();

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const result = await getWorldLeaderboard(profile?.nickname || 'Player', club?.total_xp || 0);
      setData(result);
    } catch (loadError) {
      setError(loadError.message || 'Не удалось загрузить мировой рейтинг.');
    } finally {
      setLoading(false);
    }
  }, [profile?.nickname, club?.total_xp]);

  useEffect(() => {
    let current = true;
    if (!focused || !configured) return undefined;
    isWorldLeaderboardJoined().then((isJoined) => {
      if (!current) return;
      setJoined(isJoined);
      if (isJoined) load();
    }).catch((checkError) => { if (current) setError(checkError.message || 'Не удалось проверить подключение.'); });
    return () => { current = false; };
  }, [focused, configured, load]);

  const connect = async () => {
    setLoading(true);
    setError('');
    try {
      const result = await joinWorldLeaderboard(profile?.nickname || 'Player', club?.total_xp || 0);
      setData(result);
      setJoined(true);
    } catch (connectError) {
      setError(connectError.message || 'Не удалось подключиться к рейтингу.');
    } finally { setLoading(false); }
  };

  const disconnect = () => Alert.alert('Покинуть мировой рейтинг?', 'Твой клуб исчезнет из списка. Заработанные значки останутся у аккаунта.', [
    { text: 'Остаться', style: 'cancel' },
    { text: 'Покинуть', style: 'destructive', onPress: async () => {
      setLoading(true);
      try {
        await leaveWorldLeaderboard();
        setJoined(false);
        setData({ leaders: [], me: null, badges: [] });
      } catch (disconnectError) { setError(disconnectError.message || 'Не удалось покинуть рейтинг.'); }
      finally { setLoading(false); }
    } },
  ]);

  return (
    <Screen>
      <Pressable onPress={() => navigation.goBack()} style={{ flexDirection: 'row', alignItems: 'center', gap: 7 }}>
        <Text style={{ color: COLORS.ink, fontWeight: '800' }}>‹ Назад</Text>
      </Pressable>
      <View>
        <Text style={{ color: COLORS.muted, fontSize: 11 }}>GLOBAL CLUB RANKING</Text>
        <Text style={{ color: COLORS.ink, fontSize: 25, fontWeight: '900', marginTop: 2 }}>Мировой рейтинг</Text>
        <Text style={{ color: COLORS.muted, fontSize: 11, marginTop: 3 }}>Клубы соревнуются по репутации — общему XP.</Text>
      </View>

      <Card style={{ backgroundColor: '#F8EFD9', borderColor: '#D4B66E' }}>
        <Text style={{ color: COLORS.ink, fontSize: 14, fontWeight: '900' }}>Награда недели · Чемпион мира 👑</Text>
        <Text style={{ color: COLORS.muted, fontSize: 11, lineHeight: 16, marginTop: 5 }}>
          Удерживай 1-е место в ежедневном снимке рейтинга семь дней подряд — получишь уникальный значок в профиль.
        </Text>
      </Card>

      {!configured ? (
        <Card>
          <Text style={{ color: COLORS.ink, fontSize: 13, fontWeight: '900' }}>Рейтинг ещё не подключён</Text>
          <Text style={{ color: COLORS.muted, fontSize: 11, lineHeight: 16, marginTop: 5 }}>
            Для общего рейтинга нужен сервер. Добавь URL и публичный ключ Supabase в файл .env и выполни SQL-настройку из папки supabase.
          </Text>
        </Card>
      ) : !joined ? (
        <Card>
          <Text style={{ color: COLORS.ink, fontSize: 13, fontWeight: '900' }}>Подключиться к общему рейтингу</Text>
          <Text style={{ color: COLORS.muted, fontSize: 11, lineHeight: 16, marginTop: 5 }}>
            В списке будут видны твой ник и максимальная репутация клуба (XP). Создастся анонимный аккаунт, привязанный к этой установке. Подключение добровольное.
          </Text>
          <GameButton title="Подключиться" onPress={connect} loading={loading} style={{ marginTop: 12 }} />
          {error ? <Text style={{ color: COLORS.danger, fontSize: 11, marginTop: 8 }}>{error}</Text> : null}
        </Card>
      ) : (
        <>
          <View style={{ flexDirection: 'row', justifyContent: 'flex-end' }}>
            <GameButton title="Покинуть рейтинг" compact variant="ghost" onPress={disconnect} disabled={loading} />
          </View>
          <Card padding={13}>
            <SectionTitle title="Твоё место" subtitle={data.me ? `${data.me.reputation} XP репутации` : 'После синхронизации появится твоя позиция'} />
            {loading && !data.me ? <ActivityIndicator color={COLORS.plum} /> : data.me ? (
              <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
                <Text style={{ color: COLORS.plum, fontSize: 24, fontWeight: '900' }}>#{data.me.place}</Text>
                <Text style={{ color: COLORS.ink, fontSize: 14, fontWeight: '900', flex: 1, marginLeft: 12 }}>{data.me.display_name}</Text>
                <Pill label={`${data.me.reputation} XP`} color={COLORS.goldLight} textColor="#8C682F" />
              </View>
            ) : null}
          </Card>

          <SectionTitle title="Топ клубов" subtitle="Позиции обновляются при подключении игроков" right={<GameButton title="Обновить" compact variant="soft" onPress={load} loading={loading} />} />
          {loading && !data.leaders.length ? <ActivityIndicator color={COLORS.plum} /> : data.leaders.map((player) => (
            <Card key={player.player_id} padding={11} style={{ backgroundColor: player.player_id === data.me?.player_id ? COLORS.lavenderLight : COLORS.paper }}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
                <View style={{ width: 34, height: 34, borderRadius: 12, backgroundColor: player.place <= 3 ? COLORS.goldLight : '#F1E9E5', alignItems: 'center', justifyContent: 'center' }}>
                  <Text style={{ color: COLORS.plum, fontSize: 13, fontWeight: '900' }}>{player.place <= 3 ? ['🥇', '🥈', '🥉'][player.place - 1] : `#${player.place}`}</Text>
                </View>
                <Text numberOfLines={1} style={{ color: COLORS.ink, fontSize: 12, fontWeight: '900', flex: 1 }}>{player.display_name}</Text>
                <Pill label={`${player.reputation} XP`} color={COLORS.goldLight} textColor="#8C682F" />
              </View>
            </Card>
          ))}

          {data.badges.length ? (
            <View style={{ gap: 8 }}>
              <SectionTitle title="Твои мировые значки" />
              {data.badges.map((badge) => {
                const definition = BADGES[badge.badge_code] || { title: badge.badge_code, icon: '🏅', color: COLORS.goldLight };
                return <Card key={`${badge.badge_code}-${badge.week_start}`} padding={11}>
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
                    <Text style={{ fontSize: 27 }}>{definition.icon}</Text>
                    <View style={{ flex: 1 }}><Text style={{ color: COLORS.ink, fontSize: 12, fontWeight: '900' }}>{definition.title}</Text><Text style={{ color: COLORS.muted, fontSize: 10, marginTop: 3 }}>Неделя с {badge.week_start}</Text></View>
                    <Pill label="Получен" color={definition.color} textColor="#8C682F" />
                  </View>
                </Card>;
              })}
            </View>
          ) : null}
          {error ? <Text style={{ color: COLORS.danger, fontSize: 11 }}>{error}</Text> : null}
        </>
      )}
    </Screen>
  );
}
