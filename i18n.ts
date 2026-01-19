
import i18n from 'i18next';
import { initReactI18next } from 'react-i18next';
import LanguageDetector from 'i18next-browser-languagedetector';

const resources = {
  en: {
    translation: {
      sidebar: {
        title: 'king',
        subtitle: 'Billionaire Edition',
        master_console: 'Master Console',
        director_mode: 'Live Director',
        neural_uplink: 'Neural Uplink',
        access_level: 'Access Level',
        sovereign_owner: 'SOVEREIGN OWNER'
      },
      header: {
        performance_matrix: 'Performance Matrix',
        neural_settings: 'Neural Settings',
        neural_engine: 'Neural Engine',
        viral_score: 'Viral Score',
        uplink_stable: 'UPLINK STABLE'
      },
      dashboard: {
        emotion_heatmap: 'Emotion Heatmap V1',
        happy: 'Happy',
        surprise: 'Surprise',
        bored: 'Bored',
        retention_risk: 'RETENTION RISK',
        retention_predictor: 'Retention Predictor',
        url_placeholder: 'Paste YouTube URL...',
        chat_placeholder: 'Add specific context or direction...',
        director_insight: "Director's Insight",
        waiting: 'Waiting for content ingestion. Command king to begin.',
        consulting: 'Consulting king Brain V1...',
        thumbnail_genius: 'Thumbnail Genius',
        no_candidates: 'No candidates identified yet.',
        score: 'Score',
        viral_simulator: 'Viral Simulator (1,000 AI Viewers)',
        viral_prob: 'Buzz Probability',
        autocut_title: 'AI Auto-Cut Logic',
        autocut_btn: 'Generate Cut List',
        global_strategy: 'Global Expansion Engine',
        generate_global: 'Generate Multilingual Assets'
      },
      director: {
        title: 'Real-time Director Mode',
        status_idle: 'System Standby',
        status_active: 'Directing Live',
        start_btn: 'Activate Sovereign Vision',
        stop_btn: 'Terminate Session'
      },
      settings: {
        title: 'Neural Interface Configuration',
        subtitle: 'Secure Sovereign Storage Activated',
        core_uplink: 'Neural Core Uplink',
        access_token: 'Access Token (Encrypted)',
        token_placeholder: 'king-••••••••••••••••',
        token_hint: 'Stored locally. Never touches our servers.',
        sync_btn: 'Synchronize Neural State'
      },
      footer: {
        env: 'king AI / Sovereign Analytics Environment'
      }
    }
  },
  ja: {
    translation: {
      sidebar: {
        title: 'king',
        subtitle: 'ビリオネア・エディション',
        master_console: 'マスター・コンソール',
        director_mode: 'ライブ・ディレクター',
        neural_uplink: 'ニューラル・アップリンク',
        access_level: 'アクセス権限',
        sovereign_owner: '最高責任者'
      },
      header: {
        performance_matrix: 'パフォーマンス・マトリクス',
        neural_settings: 'システム設定',
        neural_engine: '解析エンジン',
        viral_score: '拡散スコア',
        uplink_stable: '接続安定'
      },
      dashboard: {
        emotion_heatmap: '感情ヒートマップ V1',
        happy: '盛り上がり',
        surprise: '驚き',
        bored: '退屈',
        retention_risk: '離脱の予兆',
        retention_predictor: '視聴維持率予測',
        url_placeholder: 'YouTube URLを貼り付け...',
        chat_placeholder: 'コンテキストや指示を入力...',
        director_insight: 'ディレクターの洞察',
        waiting: '解析対象の入力を待機中。kingに指令を出してください。',
        consulting: 'king Brain V1 が解析中...',
        thumbnail_genius: 'サムネイル・ジーニアス',
        no_candidates: '候補はまだ特定されていません。',
        score: 'スコア',
        viral_simulator: 'バイラル・シミュレーター (仮想1,000人)',
        viral_prob: 'バズる確率',
        autocut_title: 'AIオートカット・ロジック',
        autocut_btn: 'カット指示書を生成',
        global_strategy: 'ワンクリック世界戦略',
        generate_global: '多言語アセット生成'
      },
      director: {
        title: 'リアルタイム・ディレクター・モード',
        status_idle: 'システム待機中',
        status_active: 'ライブ・ディレクション中',
        start_btn: '王の視界を起動',
        stop_btn: 'セッション終了'
      },
      settings: {
        title: 'ニューラル・インターフェース設定',
        subtitle: 'セキュア・ストレージ有効化済み',
        core_uplink: 'ニューラル・コア接続',
        access_token: 'アクセス・トークン (暗号化)',
        token_placeholder: 'king-••••••••••••••••',
        token_hint: 'ローカルに保存されます。サーバーには送信されません。',
        sync_btn: 'ニューラル状態を同期'
      },
      footer: {
        env: 'king AI / 統治解析環境'
      }
    }
  }
};

i18n
  .use(LanguageDetector)
  .use(initReactI18next)
  .init({
    resources,
    fallbackLng: 'en',
    interpolation: {
      escapeValue: false
    }
  });

export default i18n;
