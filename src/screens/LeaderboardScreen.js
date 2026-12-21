import React, { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, Text, View } from 'react-native';
import { useIsFocused, useNavigation } from '@react-navigation/native';
import Icon from '../components/Icon';
import { showDialog } from '../components/GameDialog';
import { HeroPanel, IconTile, LOOK, PageHeader, Panel, RowCard, Tag } from '../components/ClubUi';
import { Card, GameButton, Screen, SectionTitle } from '../components/ui';
import { useGameStore } from '../store/gameStore';
import { getWorldLeaderboard, isWorldLeaderboardConfigured, isWorldLeaderboardJoined, joinWorldLeaderboard, leaveWorldLeaderboard } from '../services/WorldLeaderboardService';
import { COLORS } from '../utils/constants';

const ERROR = '#A33F50';
const BADGES = {
  WORLD_CHAMPION: { title: 'Чемпион мира', icon: 'crown' },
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

  const disconnect = () => showDialog({ tone: 'danger', icon: 'trophy', title: 'Покинуть мировой рейтинг?', message: 'Твой клуб исчезнет из списка. Заработанные значки останутся у аккаунта.', buttons: [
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
  ] });

  return (
    <Screen>
      <PageHeader eyebrow="LIGHT MUSIC CLUB / RANKING" title="Мировой рейтинг" subtitle="Клубы соревнуются по репутации — общему XP." onBack={() => navigation.goBack()} />

      <HeroPanel>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
          <View style={{ width: 52, height: 52, borderRadius: 15, borderWidth: 2, borderColor: LOOK.gold, backgroundColor: '#64496F', alignItems: 'center', justifyContent: 'center' }}><Icon name="crown" size={34} /></View>
          <View style={{ flex: 1 }}>
            <Text style={{ color: LOOK.cream, fontSize: 16, fontWeight: '900' }}>Награда недели · Чемпион мира</Text>
            <Text style={{ color: LOOK.soft, fontSize: 12, lineHeight: 17, marginTop: 3 }}>Удерживай 1-е место в ежедневном снимке рейтинга семь дней подряд — получишь уникальный значок в профиль.</Text>
          </View>
        </View>
      </HeroPanel>

      {!configured ? (
        <Panel title="Рейтинг ещё не подключён" icon="dish" accent="#DDE9F2">
          <Text style={{ color: COLORS.muted, fontSize: 13, lineHeight: 19 }}>
            Для общего рейтинга нужен сервер. Добавь URL и публичный ключ Supabase в файл .env и выполни SQL-настройку из папки supabase.
          </Text>
        </Panel>
      ) : !joined ? (
        <Panel title="Подключиться к общему рейтингу" icon="globe" accent="#DDE9F2">
          <Text style={{ color: COLORS.muted, fontSize: 13, lineHeight: 19 }}>
            В списке будут видны твой ник и максимальная репутация клуба (XP). Создастся анонимный аккаунт, привязанный к этой установке. Подключение добровольное.
          </Text>
          <GameButton title="Подключиться" onPress={connect} loading={loading} style={{ marginTop: 12 }} />
          {error ? <Text style={{ color: ERROR, fontSize: 13, lineHeight: 18, marginTop: 8 }}>{error}</Text> : null}
        </Panel>
      ) : (
        <>
          <Panel title="Твоё место" icon="medal_star" accent="#F9E7BF">
            {loading && !data.me ? <ActivityIndicator color={COLORS.plum} /> : data.me ? (
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
                <Text style={{ color: COLORS.plum, fontSize: 26, fontWeight: '900' }}>#{data.me.place}</Text>
                <Text numberOfLines={1} style={{ color: COLORS.ink, fontSize: 15, fontWeight: '900', flex: 1 }}>{data.me.display_name}</Text>
                <Tag label={`${data.me.reputation} XP`} style={{ alignSelf: 'center' }} />
              </View>
            ) : <Text style={{ color: COLORS.muted, fontSize: 13 }}>После синхронизации появится твоя позиция.</Text>}
          </Panel>

          <SectionTitle title="Топ клубов" subtitle="Позиции обновляются при подключении игроков" right={<GameButton title="Обновить" compact variant="quiet" onPress={load} loading={loading} />} />
          {loading && !data.leaders.length ? <ActivityIndicator color={COLORS.plum} /> : data.leaders.map((player) => (
            <Card key={player.player_id} padding={10} style={player.player_id === data.me?.player_id ? { backgroundColor: '#FFF1CC' } : null}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 11 }}>
                <IconTile size={40} color={player.place <= 3 ? '#FBE9BF' : '#F1E9E5'}>
                  {player.place <= 3
                    ? <Icon testID={`medal-${player.place}`} name={['medal_gold', 'medal_silver', 'medal_bronze'][player.place - 1]} size={28} />
                    : <Text style={{ color: COLORS.plum, fontSize: 13, fontWeight: '900' }}>{`#${player.place}`}</Text>}
                </IconTile>
                <Text numberOfLines={1} style={{ color: COLORS.ink, fontSize: 14, fontWeight: '900', flex: 1 }}>{player.display_name}</Text>
                <Tag label={`${player.reputation} XP`} style={{ alignSelf: 'center' }} />
              </View>
            </Card>
          ))}

          {data.badges.length ? (
            <View style={{ gap: 10 }}>
              <SectionTitle title="Твои мировые значки" />
              {data.badges.map((badge) => {
                const definition = BADGES[badge.badge_code] || { title: badge.badge_code, icon: 'medal_star' };
                return <RowCard key={`${badge.badge_code}-${badge.week_start}`} icon={definition.icon} color="#FBE9BF" title={definition.title} subtitle={`Неделя с ${badge.week_start}`} right={<Tag icon="check" label="Получен" color="#DDF0E1" textColor="#2F6340" />} />;
              })}
            </View>
          ) : null}
          {error ? <Text style={{ color: ERROR, fontSize: 13, lineHeight: 18 }}>{error}</Text> : null}
          <GameButton title="Покинуть рейтинг" variant="quiet" onPress={disconnect} disabled={loading} />
        </>
      )}
    </Screen>
  );
}
