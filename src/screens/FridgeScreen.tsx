import React, { useState, useEffect, useMemo } from "react";
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  StyleSheet,
  Alert,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  Modal,
  Keyboard,
  TouchableWithoutFeedback,
} from "react-native";
import {
  collection,
  addDoc,
  onSnapshot,
  deleteDoc,
  doc,
  query,
  orderBy,
  getDoc,
  setDoc,
} from "firebase/firestore";
import { db } from "../services/firebase";
import { useAuth } from "../contexts/AuthContext";
import { FridgeItem, FridgeCategory, FridgeUnit, CATEGORIES } from "../types";

const CATEGORY_KEYS = Object.keys(CATEGORIES) as FridgeCategory[];

function daysUntilExpiry(expiresAt: string | null): number | null {
  if (!expiresAt) return null;
  const diff = new Date(expiresAt).getTime() - new Date().getTime();
  return Math.ceil(diff / (1000 * 60 * 60 * 24));
}

function ExpiryBadge({ expiresAt }: { expiresAt: string | null }) {
  if (!expiresAt) return null;
  const days = daysUntilExpiry(expiresAt);
  if (days === null) return null;
  const color = days < 0 ? "#e53935" : days <= 3 ? "#FF7043" : "#4CAF50";
  const label =
    days < 0
      ? "Vencido"
      : days === 0
        ? "Vence hoje"
        : days === 1
          ? "Vence amanhã"
          : `${days}d`;
  return (
    <View style={[styles.expiryBadge, { backgroundColor: color }]}>
      <Text style={styles.expiryBadgeText}>{label}</Text>
    </View>
  );
}

export default function FridgeScreen({ route }: any) {
  const { familyId } = route.params;
  const { user } = useAuth();
  const [items, setItems] = useState<FridgeItem[]>([]);
  const [quickItems, setQuickItems] = useState<string[]>([]);
  const [modalVisible, setModalVisible] = useState(false);
  const [name, setName] = useState("");
  const [category, setCategory] = useState<FridgeCategory>("other");
  const [quantity, setQuantity] = useState("1");
  const [unit, setUnit] = useState<FridgeUnit>("un");
  const [expiresAt, setExpiresAt] = useState("");

  useEffect(() => {
    const q = query(
      collection(db, "families", familyId, "fridge"),
      orderBy("createdAt", "asc"),
    );
    const unsubscribe = onSnapshot(q, (snapshot) => {
      const data = snapshot.docs.map((d) => ({
        id: d.id,
        ...d.data(),
      })) as FridgeItem[];
      setItems(data);
    });
    return unsubscribe;
  }, [familyId]);

  useEffect(() => {
    loadQuickItems();
  }, []);

  async function loadQuickItems() {
    const ref = doc(db, "families", familyId, "meta", "quickItems");
    const snap = await getDoc(ref);
    if (snap.exists()) {
      const usage: Record<string, number> = snap.data().usage || {};
      const sorted = Object.entries(usage)
        .sort((a, b) => b[1] - a[1])
        .slice(0, 8)
        .map(([n]) => n);
      setQuickItems(sorted);
    }
  }

  async function incrementQuickItem(itemName: string) {
    const ref = doc(db, "families", familyId, "meta", "quickItems");
    const snap = await getDoc(ref);
    const usage = snap.exists() ? snap.data().usage || {} : {};
    usage[itemName] = (usage[itemName] || 0) + 1;
    await setDoc(ref, { usage });
  }

  function resetForm() {
    setName("");
    setCategory("other");
    setQuantity("1");
    setUnit("un");
    setExpiresAt("");
  }

  async function handleAdd() {
    if (!name.trim()) return;
    let expiryDate: string | null = null;
    if (expiresAt.trim()) {
      const parts = expiresAt.trim().split("/");
      if (parts.length === 3) {
        expiryDate = new Date(
          parseInt(parts[2]),
          parseInt(parts[1]) - 1,
          parseInt(parts[0]),
        ).toISOString();
      }
    }
    await addDoc(collection(db, "families", familyId, "fridge"), {
      name: name.trim(),
      category,
      quantity: parseFloat(quantity) || 1,
      unit,
      expiresAt: expiryDate,
      addedBy: user?.displayName || "Alguém",
      createdAt: new Date(),
    });
    await incrementQuickItem(name.trim());
    await loadQuickItems();
    resetForm();
    setModalVisible(false);
  }

  async function handleFinished(item: FridgeItem) {
    Alert.alert("Acabou?", `Mover "${item.name}" para a lista de compras?`, [
      { text: "Cancelar", style: "cancel" },
      {
        text: "Sim, acabou!",
        style: "destructive",
        onPress: async () => {
          await addDoc(collection(db, "families", familyId, "shoppingList"), {
            name: item.name,
            category: item.category,
            checked: false,
            store: null,
            addedBy: user?.displayName || "Alguém",
            createdAt: new Date(),
          });
          await deleteDoc(doc(db, "families", familyId, "fridge", item.id));
        },
      },
    ]);
  }

  async function handleDelete(itemId: string) {
    Alert.alert("Remover", "Remover este item da geladeira?", [
      { text: "Cancelar", style: "cancel" },
      {
        text: "Remover",
        style: "destructive",
        onPress: () =>
          deleteDoc(doc(db, "families", familyId, "fridge", itemId)),
      },
    ]);
  }

  const expiringSoon = items.filter((i) => {
    const d = daysUntilExpiry(i.expiresAt);
    return d !== null && d <= 3;
  });

  const grouped = useMemo(() => {
    const map: Partial<Record<FridgeCategory, FridgeItem[]>> = {};
    items.forEach((item) => {
      if (!map[item.category]) map[item.category] = [];
      map[item.category]!.push(item);
    });
    return map;
  }, [items]);

  return (
    <TouchableWithoutFeedback onPress={Keyboard.dismiss}>
      <KeyboardAvoidingView
        style={styles.container}
        behavior={Platform.OS === "ios" ? "padding" : undefined}
      >
        <View style={styles.header}>
          <Text style={styles.title}>🧊 Geladeira</Text>
          <TouchableOpacity
            style={styles.addButton}
            onPress={() => setModalVisible(true)}
          >
            <Text style={styles.addButtonText}>+ Adicionar</Text>
          </TouchableOpacity>
        </View>

        {expiringSoon.length > 0 && (
          <View style={styles.banner}>
            <Text style={styles.bannerText}>
              ⚠️ {expiringSoon.length} item(s) vencendo em breve
            </Text>
          </View>
        )}

        {quickItems.length > 0 && (
          <View>
            <Text style={styles.sectionLabel}>Adicionar rápido</Text>
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              style={styles.quickRow}
            >
              {quickItems.map((q) => (
                <TouchableOpacity
                  key={q}
                  style={styles.quickChip}
                  onPress={() => {
                    setName(q);
                    setModalVisible(true);
                  }}
                >
                  <Text style={styles.quickChipText}>{q}</Text>
                </TouchableOpacity>
              ))}
            </ScrollView>
          </View>
        )}

        <ScrollView showsVerticalScrollIndicator={false}>
          {items.length === 0 && (
            <Text style={styles.empty}>Nenhum item na geladeira</Text>
          )}
          {CATEGORY_KEYS.filter((cat) => grouped[cat]?.length).map((cat) => (
            <View key={cat} style={styles.categorySection}>
              <Text style={styles.categoryHeader}>
                {CATEGORIES[cat].emoji} {CATEGORIES[cat].label}
              </Text>
              {grouped[cat]!.map((item) => (
                <View key={item.id} style={styles.item}>
                  <View style={styles.itemInfo}>
                    <Text style={styles.itemName}>{item.name}</Text>
                    <Text style={styles.itemQty}>
                      {item.quantity} {item.unit}
                    </Text>
                    <ExpiryBadge expiresAt={item.expiresAt} />
                  </View>
                  <View style={styles.itemActions}>
                    <TouchableOpacity
                      style={styles.finishedButton}
                      onPress={() => handleFinished(item)}
                    >
                      <Text style={styles.finishedText}>Acabou</Text>
                    </TouchableOpacity>
                    <TouchableOpacity onPress={() => handleDelete(item.id)}>
                      <Text style={styles.deleteText}>✕</Text>
                    </TouchableOpacity>
                  </View>
                </View>
              ))}
            </View>
          ))}
        </ScrollView>

        <Modal visible={modalVisible} animationType="slide" transparent>
          <TouchableWithoutFeedback onPress={Keyboard.dismiss}>
            <View style={styles.modalOverlay}>
              <KeyboardAvoidingView
                behavior={Platform.OS === "ios" ? "padding" : "height"}
              >
                <ScrollView>
                  <View style={styles.modalContent}>
                    <Text style={styles.modalTitle}>Adicionar item</Text>

                    <TextInput
                      style={styles.input}
                      placeholder="Nome do item"
                      placeholderTextColor="#999"
                      value={name}
                      onChangeText={setName}
                    />

                    <Text style={styles.label}>Categoria</Text>
                    <ScrollView
                      horizontal
                      showsHorizontalScrollIndicator={false}
                      style={styles.chipRow}
                    >
                      {CATEGORY_KEYS.map((cat) => (
                        <TouchableOpacity
                          key={cat}
                          style={[
                            styles.chip,
                            category === cat && styles.chipActive,
                          ]}
                          onPress={() => {
                            setCategory(cat);
                            setUnit(CATEGORIES[cat].units[0]);
                          }}
                        >
                          <Text
                            style={[
                              styles.chipText,
                              category === cat && styles.chipTextActive,
                            ]}
                          >
                            {CATEGORIES[cat].emoji} {CATEGORIES[cat].label}
                          </Text>
                        </TouchableOpacity>
                      ))}
                    </ScrollView>

                    <Text style={styles.label}>Quantidade</Text>
                    <View style={styles.qtyRow}>
                      <TextInput
                        style={[styles.input, { flex: 1, marginRight: 8 }]}
                        placeholder="1"
                        placeholderTextColor="#999"
                        value={quantity}
                        onChangeText={setQuantity}
                        keyboardType="numeric"
                      />
                      <View style={styles.unitRow}>
                        {CATEGORIES[category].units.map((u) => (
                          <TouchableOpacity
                            key={u}
                            style={[
                              styles.unitChip,
                              unit === u && styles.unitChipActive,
                            ]}
                            onPress={() => setUnit(u)}
                          >
                            <Text
                              style={[
                                styles.unitChipText,
                                unit === u && styles.unitChipTextActive,
                              ]}
                            >
                              {u}
                            </Text>
                          </TouchableOpacity>
                        ))}
                      </View>
                    </View>

                    <Text style={styles.label}>
                      Validade (dd/mm/aaaa) — opcional
                    </Text>
                    <TextInput
                      style={styles.input}
                      placeholder="ex: 15/06/2025"
                      placeholderTextColor="#999"
                      value={expiresAt}
                      onChangeText={setExpiresAt}
                      keyboardType="numeric"
                    />

                    <View style={styles.modalButtons}>
                      <TouchableOpacity
                        style={styles.cancelButton}
                        onPress={() => {
                          resetForm();
                          setModalVisible(false);
                        }}
                      >
                        <Text style={styles.cancelText}>Cancelar</Text>
                      </TouchableOpacity>
                      <TouchableOpacity
                        style={styles.saveButton}
                        onPress={handleAdd}
                      >
                        <Text style={styles.saveText}>Salvar</Text>
                      </TouchableOpacity>
                    </View>
                  </View>
                </ScrollView>
              </KeyboardAvoidingView>
            </View>
          </TouchableWithoutFeedback>
        </Modal>
      </KeyboardAvoidingView>
    </TouchableWithoutFeedback>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: "#f9f9f9",
    paddingHorizontal: 24,
    paddingTop: 60,
  },
  header: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 16,
  },
  title: { fontSize: 26, fontWeight: "bold", color: "#333" },
  addButton: {
    backgroundColor: "#4CAF50",
    borderRadius: 10,
    paddingHorizontal: 14,
    paddingVertical: 8,
  },
  addButtonText: { color: "#fff", fontWeight: "bold", fontSize: 14 },
  banner: {
    backgroundColor: "#FFF3E0",
    borderRadius: 10,
    padding: 12,
    marginBottom: 12,
  },
  bannerText: { color: "#E65100", fontSize: 14, fontWeight: "600" },
  sectionLabel: { fontSize: 13, color: "#999", marginBottom: 6 },
  quickRow: { marginBottom: 16 },
  quickChip: {
    backgroundColor: "#E8F5E9",
    borderRadius: 20,
    paddingHorizontal: 14,
    paddingVertical: 8,
    marginRight: 8,
  },
  quickChipText: { color: "#2E7D32", fontSize: 14 },
  categorySection: { marginBottom: 16 },
  categoryHeader: {
    fontSize: 15,
    fontWeight: "700",
    color: "#555",
    marginBottom: 8,
  },
  item: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#fff",
    borderRadius: 12,
    padding: 14,
    marginBottom: 8,
    borderWidth: 1,
    borderColor: "#eee",
  },
  itemInfo: { flex: 1 },
  itemName: { fontSize: 16, color: "#333", fontWeight: "600" },
  itemQty: { fontSize: 13, color: "#666", marginTop: 2 },
  itemActions: { flexDirection: "row", alignItems: "center", gap: 10 },
  finishedButton: {
    backgroundColor: "#FF7043",
    borderRadius: 8,
    paddingHorizontal: 10,
    paddingVertical: 6,
  },
  finishedText: { color: "#fff", fontSize: 13, fontWeight: "bold" },
  deleteText: { color: "#aaa", fontSize: 18 },
  empty: { textAlign: "center", color: "#aaa", marginTop: 60, fontSize: 16 },
  expiryBadge: {
    borderRadius: 6,
    paddingHorizontal: 6,
    paddingVertical: 2,
    alignSelf: "flex-start",
    marginTop: 4,
  },
  expiryBadgeText: { color: "#fff", fontSize: 11, fontWeight: "bold" },
  modalOverlay: {
    flex: 1,
    backgroundColor: "rgba(0,0,0,0.4)",
    justifyContent: "flex-end",
  },
  modalContent: {
    backgroundColor: "#fff",
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    padding: 24,
    paddingBottom: 40,
  },
  modalTitle: {
    fontSize: 20,
    fontWeight: "bold",
    color: "#333",
    marginBottom: 16,
  },
  label: { fontSize: 13, color: "#666", marginBottom: 6, marginTop: 12 },
  input: {
    backgroundColor: "#f2f2f7",
    borderRadius: 10,
    paddingHorizontal: 14,
    paddingVertical: 12,
    fontSize: 16,
    color: "#333",
    marginBottom: 4,
  },
  chipRow: { marginBottom: 4 },
  chip: {
    borderRadius: 20,
    paddingHorizontal: 12,
    paddingVertical: 8,
    marginRight: 8,
    backgroundColor: "#f2f2f7",
  },
  chipActive: { backgroundColor: "#4CAF50" },
  chipText: { fontSize: 13, color: "#555" },
  chipTextActive: { color: "#fff", fontWeight: "bold" },
  qtyRow: { flexDirection: "row", alignItems: "center" },
  unitRow: { flexDirection: "row", gap: 6, flexWrap: "wrap" },
  unitChip: {
    borderRadius: 8,
    paddingHorizontal: 10,
    paddingVertical: 8,
    backgroundColor: "#f2f2f7",
  },
  unitChipActive: { backgroundColor: "#4CAF50" },
  unitChipText: { fontSize: 13, color: "#555" },
  unitChipTextActive: { color: "#fff", fontWeight: "bold" },
  modalButtons: { flexDirection: "row", gap: 12, marginTop: 20 },
  cancelButton: {
    flex: 1,
    borderRadius: 12,
    paddingVertical: 14,
    alignItems: "center",
    backgroundColor: "#f2f2f7",
  },
  cancelText: { color: "#555", fontSize: 16 },
  saveButton: {
    flex: 1,
    borderRadius: 12,
    paddingVertical: 14,
    alignItems: "center",
    backgroundColor: "#4CAF50",
  },
  saveText: { color: "#fff", fontSize: 16, fontWeight: "bold" },
});
