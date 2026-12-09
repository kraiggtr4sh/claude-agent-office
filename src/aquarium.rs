// C:/Users/lamng/claude-agent-office/src/aquarium.rs
// Rust / src/aquarium.rs / rustc 1.98+ / 64-bit / cross-platform
// Persistent interactive pixel aquarium state backed by data/aquarium.json.

use crate::util::{now_ms, truncate_chars};
use serde::{Deserialize, Serialize};
use serde_json::Value;
use std::fs;
use std::path::{Path, PathBuf};

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct AquariumDecor {
    #[serde(default = "default_true")]
    pub bubbler: bool,
    #[serde(default = "default_true")]
    pub treasure: bool,
    #[serde(default = "default_true")]
    pub coral: bool,
    #[serde(default = "default_true")]
    pub clawd_statue: bool,
    #[serde(default = "default_true")]
    pub driftwood: bool,
    #[serde(default = "default_true")]
    pub clam: bool,
    #[serde(default = "default_true")]
    pub duckweed: bool,
}

fn default_true() -> bool {
    true
}

impl Default for AquariumDecor {
    fn default() -> Self {
        Self {
            bubbler: true,
            treasure: true,
            coral: true,
            clawd_statue: true,
            driftwood: true,
            clam: true,
            duckweed: true,
        }
    }
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct AquariumFish {
    pub id: String,
    pub species: String,
    pub name: String,
    pub xp: f64,
    pub hunger: f64,
    pub happiness: f64,
    pub adopted_at: u64,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct AquariumState {
    pub coins: u64,
    pub total_fed: u64,
    pub auto_feed: bool,
    pub cleanliness: f64,
    pub lighting: String,
    #[serde(default)]
    pub decor: AquariumDecor,
    pub fish: Vec<AquariumFish>,
    pub updated_at: u64,
}

impl AquariumState {
    pub fn default_new() -> Self {
        let now = now_ms();
        Self {
            coins: 120,
            total_fed: 0,
            auto_feed: false,
            cleanliness: 96.0,
            lighting: "reef".to_string(),
            decor: AquariumDecor::default(),
            fish: vec![
                AquariumFish {
                    id: "fish-starter-1".to_string(),
                    species: "clownfish".to_string(),
                    name: "Nemo".to_string(),
                    xp: 12.0,
                    hunger: 85.0,
                    happiness: 92.0,
                    adopted_at: now,
                },
                AquariumFish {
                    id: "fish-starter-2".to_string(),
                    species: "neon_tetra".to_string(),
                    name: "Neon".to_string(),
                    xp: 8.0,
                    hunger: 88.0,
                    happiness: 90.0,
                    adopted_at: now,
                },
            ],
            updated_at: now,
        }
    }

    pub fn load_or_create(data_dir: &Path) -> Self {
        let file_path = aquarium_file_path(data_dir);
        if let Ok(raw) = fs::read_to_string(&file_path) {
            if let Ok(parsed) = serde_json::from_str::<AquariumState>(&raw) {
                return parsed;
            }
        }
        let initial = Self::default_new();
        let mut init_copy = initial.clone();
        init_copy.save(data_dir);
        init_copy
    }

    pub fn save(&mut self, data_dir: &Path) {
        self.updated_at = now_ms();
        let file_path = aquarium_file_path(data_dir);
        if fs::create_dir_all(data_dir).is_ok() {
            if let Ok(json) = serde_json::to_string_pretty(self) {
                let _ = fs::write(file_path, json);
            }
        }
    }

    pub fn award_coins(&mut self, amount: u64, data_dir: &Path) {
        self.coins = self.coins.saturating_add(amount).min(99_999);
        self.save(data_dir);
    }

    pub fn update_from_payload(&mut self, body: &Value, data_dir: &Path) -> bool {
        let Some(obj) = body.as_object() else {
            return false;
        };
        let Some(fish_arr) = obj.get("fish").and_then(|v| v.as_array()) else {
            return false;
        };

        let coins = obj
            .get("coins")
            .and_then(|v| v.as_f64())
            .map(|n| n.clamp(0.0, 99_999.0) as u64)
            .unwrap_or(self.coins);

        let total_fed = obj
            .get("totalFed")
            .and_then(|v| v.as_f64())
            .map(|n| n.max(0.0) as u64)
            .unwrap_or(self.total_fed);

        let auto_feed = obj
            .get("autoFeed")
            .and_then(|v| v.as_bool())
            .unwrap_or(false);

        let cleanliness = obj
            .get("cleanliness")
            .and_then(|v| v.as_f64())
            .map(|n| n.clamp(0.0, 100.0))
            .unwrap_or(self.cleanliness);

        let lighting = match obj.get("lighting").and_then(|v| v.as_str()) {
            Some(l @ ("reef" | "warm" | "deep" | "sakura")) => l.to_string(),
            _ => {
                if self.lighting.is_empty() {
                    "reef".to_string()
                } else {
                    self.lighting.clone()
                }
            }
        };

        let decor_obj = obj.get("decor").and_then(|v| v.as_object());
        let decor_bool = |key: &str| -> bool {
            decor_obj
                .and_then(|d| d.get(key))
                .and_then(|v| v.as_bool())
                .unwrap_or(true)
        };

        let decor = AquariumDecor {
            bubbler: decor_bool("bubbler"),
            treasure: decor_bool("treasure"),
            coral: decor_bool("coral"),
            clawd_statue: decor_bool("clawdStatue"),
            driftwood: decor_bool("driftwood"),
            clam: decor_bool("clam"),
            duckweed: decor_bool("duckweed"),
        };

        let now = now_ms();
        let fish: Vec<AquariumFish> = fish_arr
            .iter()
            .take(30)
            .map(|f| {
                let fo = f.as_object();
                let id = fo
                    .and_then(|m| m.get("id"))
                    .and_then(|v| v.as_str())
                    .filter(|s| !s.is_empty())
                    .map(|s| s.to_string())
                    .unwrap_or_else(|| format!("fish-{now}"));
                let species = fo
                    .and_then(|m| m.get("species"))
                    .and_then(|v| v.as_str())
                    .filter(|s| !s.is_empty())
                    .unwrap_or("clownfish")
                    .to_string();
                let name = fo
                    .and_then(|m| m.get("name"))
                    .and_then(|v| v.as_str())
                    .filter(|s| !s.is_empty())
                    .map(|s| truncate_chars(s, 18))
                    .unwrap_or_else(|| "Bubbles".to_string());
                let xp = fo
                    .and_then(|m| m.get("xp"))
                    .and_then(|v| v.as_f64())
                    .unwrap_or(0.0)
                    .clamp(0.0, 9999.0);
                let hunger = fo
                    .and_then(|m| m.get("hunger"))
                    .and_then(|v| v.as_f64())
                    .unwrap_or(80.0)
                    .clamp(0.0, 100.0);
                let happiness = fo
                    .and_then(|m| m.get("happiness"))
                    .and_then(|v| v.as_f64())
                    .unwrap_or(85.0)
                    .clamp(0.0, 100.0);
                let adopted_at = fo
                    .and_then(|m| m.get("adoptedAt"))
                    .and_then(|v| v.as_u64().or_else(|| v.as_f64().map(|n| n as u64)))
                    .filter(|&t| t > 0)
                    .unwrap_or(now);
                AquariumFish {
                    id,
                    species,
                    name,
                    xp,
                    hunger,
                    happiness,
                    adopted_at,
                }
            })
            .collect();

        self.coins = coins;
        self.total_fed = total_fed;
        self.auto_feed = auto_feed;
        self.cleanliness = cleanliness;
        self.lighting = lighting;
        self.decor = decor;
        self.fish = fish;
        self.save(data_dir);
        true
    }
}

fn aquarium_file_path(data_dir: &Path) -> PathBuf {
    data_dir.join("aquarium.json")
}
