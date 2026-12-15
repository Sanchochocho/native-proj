import React, { useEffect, useRef } from 'react';
import { Pressable, Text, View } from 'react-native';
import PixelCharacter from '../components/PixelCharacter';
import { starsFor } from './engine';
import { GAME_INFO } from './ArcadeRun';
import { CountUp, EntranceView, FloatingNotes, StarRow, STAGE } from './ArcadeFx';

const RANK_TEXT = [
  'Не сдавайся — каждая репетиция делает тебя сильнее!',
  'Неплохо! Ещё немного практики — и будет звезда.',
  'Отличная репетиция! Клуб тобой гордится.',
  'Идеальное исполнение! Настоящая звезда сцены!',
];

export function BigButton({ title, icon, onPress, tone = 'gold', disabled = false, testID }) {
  const gold = tone === 'gold';
  return (
    <Pressable
      testID={testID}
      accessibilityRole="button"
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => ({
        minHeight: 54, borderRadius: 14, flexDirection: 'row', gap: 9, alignItems: 'center', justifyContent: 'center',
        backgroundColor: gold ? (pressed ? '#DDB25F' : STAGE.gold) : (pressed ? '#F0E1CB' : '#FFF4E2'),
        borderWidth: 3, borderBottomWidth: 6, borderColor: gold ? '#6B4A1F' : '#4A3552',
        opacity: disabled ? 0.55 : 1, transform: [{ translateY: pressed ? 2 : 0 }],
      })}
    >
      <Text style={{ fontSize: 17, color: '#3A2C42', fontWeight: '900' }}>{icon}</Text>
      <Text style={{ fontSize: 14, color: '#3A2C42', fontWeight: '900', letterSpacing: 0.6 }}>{title}</Text>
    </Pressable>
  );
}

function StatChip({ label, value }) {
  return (
    <View style={{ flex: 1, alignItems: 'center', paddingVertical: 8, borderRadius: 12, backgroundColor: '#251B2D', borderWidth: 1, borderColor: STAGE.line }}>
      <Text style={{ color: STAGE.soft, fontSize: 9, fontWeight: '900', letterSpacing: 1 }}>{label}</Text>
      <Text style={{ color: STAGE.cream, fontSize: 17, fontWeight: '900', marginTop: 2 }}>{value}</Text>
    </View>
  );
}

function RewardPill({ text, bg, color }) {
  return <View style={{ paddingHorizontal: 12, paddingVertical: 7, borderRadius: 10, backgroundColor: bg }}><Text style={{ color, fontSize: 12, fontWeight: '900' }}>{text}</Text></View>;
}

export default function ArcadeResult({ code, result, busy, sound, reduceMotion = false, onAgain, onMenu }) {
  const stars = starsFor(result.score, result.maxScore);
  const accuracy = Math.round((result.score / Math.max(1, result.maxScore)) * 100);
  const info = GAME_INFO[code] || GAME_INFO.rhythm;
  const soundRef = useRef(sound);
  soundRef.current = sound;

  useEffect(() => {
    soundRef.current?.(stars >= 2 ? 'fanfare' : stars === 1 ? 'success' : 'lose');
  }, [stars]);

  const reward = result.reward;
  return (
    <View style={{ gap: 12 }}>
      <View testID="arcade-result" style={{ borderRadius: 18, backgroundColor: STAGE.bg, borderWidth: 3, borderColor: '#1E1626', padding: 16, alignItems: 'center', gap: 10, overflow: 'hidden' }}>
        <FloatingNotes reduceMotion={reduceMotion} />
        <Text style={{ color: STAGE.gold, fontSize: 10, fontWeight: '900', letterSpacing: 2 }}>РЕПЕТИЦИЯ ЗАВЕРШЕНА</Text>
        <Text style={{ color: STAGE.cream, fontSize: 16, fontWeight: '900' }}>{info.icon} {info.title}</Text>
        <StarRow stars={stars} sound={sound} reduceMotion={reduceMotion} />
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
          <PixelCharacter memberId={stars >= 2 ? 'yui' : 'mio'} state={stars >= 2 ? 'happy' : 'practice'} size={74} reduceMotion={reduceMotion} />
          <View>
            <View style={{ flexDirection: 'row', alignItems: 'baseline' }}>
              <CountUp testID="result-score" value={result.score} style={{ color: STAGE.gold, fontSize: 44, fontWeight: '900' }} />
              <Text style={{ color: STAGE.cream, fontSize: 22, fontWeight: '900' }}> / {result.maxScore}</Text>
            </View>
            <Text style={{ color: STAGE.soft, fontSize: 11, fontWeight: '900' }}>ТОЧНОСТЬ {accuracy}%</Text>
          </View>
        </View>
        <Text style={{ color: STAGE.cream, fontSize: 12, textAlign: 'center', lineHeight: 17 }}>{RANK_TEXT[stars]}</Text>
        <View style={{ flexDirection: 'row', gap: 8, alignSelf: 'stretch' }}>
          <StatChip label="ЛУЧШЕЕ КОМБО" value={`×${result.bestCombo || 0}`} />
          <StatChip label="ПРОМАХИ" value={result.misses || 0} />
        </View>

        {reward ? (
          <EntranceView reduceMotion={reduceMotion} style={{ flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', gap: 8 }}>
            <RewardPill text={`${String(reward.difficulty || 'Лёгкий').toUpperCase()}${reward.multiplier > 1 ? ` · ×${reward.multiplier}` : ''}`} bg="#E9E1F3" color="#5A465F" />
            <RewardPill text={`+${reward.xp} XP`} bg="#DDF0DF" color="#3F6B49" />
            <RewardPill text={`+${reward.coins} МОНЕТ`} bg="#F8E6C2" color="#80591F" />
          </EntranceView>
        ) : (
          <Text style={{ color: STAGE.soft, fontSize: 10 }}>{result.saveError ? `Не удалось сохранить: ${result.saveError}` : 'Сохраняем результат…'}</Text>
        )}
        {reward && !reward.rewarded ? <Text style={{ color: STAGE.soft, fontSize: 10, textAlign: 'center' }}>Лимит наград на сегодня исчерпан — но играть можно сколько угодно!</Text> : null}

        {result.linkedQuestTitle ? (
          <View style={{ alignSelf: 'stretch', borderRadius: 12, padding: 10, gap: 4, backgroundColor: result.questPassed ? '#35513F' : '#4A3B55', borderWidth: 1, borderColor: result.questPassed ? STAGE.good : STAGE.line }}>
            <Text style={{ color: STAGE.gold, fontSize: 9, fontWeight: '900', letterSpacing: 1 }}>МУЗЫКАЛЬНАЯ МИССИЯ</Text>
            <Text style={{ color: STAGE.cream, fontSize: 11 }}>{result.linkedQuestTitle}</Text>
            <Text style={{ color: result.questPassed ? '#CDEFD5' : '#F1DDC0', fontSize: 10, fontWeight: '900' }}>
              {result.questPassed
                ? `ВЫПОЛНЕНА · +${result.questReward.xp} XP · +${result.questReward.coins} МОНЕТ · +${result.questReward.bond} BOND`
                : result.questError ? `Не удалось закрыть миссию: ${result.questError}` : 'Нужно набрать не меньше 60% — попробуй ещё раз.'}
            </Text>
          </View>
        ) : null}
      </View>

      <BigButton testID="arcade-again" title={busy ? 'СОХРАНЯЕМ…' : 'ИГРАТЬ ЕЩЁ РАЗ'} icon="↻" tone="gold" disabled={busy} onPress={onAgain} />
      <BigButton testID="arcade-menu" title="В МЕНЮ АРКАДЫ" icon="⟵" tone="cream" disabled={busy} onPress={onMenu} />
    </View>
  );
}
