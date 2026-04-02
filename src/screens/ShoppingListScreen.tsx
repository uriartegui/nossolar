import React, { useState, useEffect } from "react";
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  FlatList,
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
  updateDoc,
  deleteDoc,
  doc,
  query,
  orderBy,
} from "firebase/firestore";
import { db } from "../services/firebase";
import { useAuth } from "../contexts/AuthContext";
import {
  ShoppingItem,
  FridgeCategory,
  FridgeUnit,
  CATEGORIES,
  UNITS,
} from "../types";

const CATEGORY_KEYS = Object.keys(CATEGORIES) as FridgeCategory[];

export default function ShoppingListScreen({ route }: any) {
  const { familyId } = route.params;
  const { user } = useAuth();
  const [items, setItems] = useState<ShoppingItem[]>([]);
  const [modalVisible, setModalVisible] = useState(false);
  const [moveModalVisible, setMoveModalVisible] = useState(false);
  const [name, setName] = useState("");
  const [category, setCategory] = useState<FridgeCategory>("other");
  const [store, setStore] = useState("");
  const [moveQuantity, setMoveQuantity] = useState("1");
  const [moveUnit, setMoveUnit] = useState<FridgeUnit>("un");
  const [moveExpiresAt, setMoveExpiresAt] = useState("");

  useEffect(() => {
    const q = query(
      collection(db, "families", familyId, "shoppingList"),
      orderBy("createdAt", "asc"),
    );
    const unsubscribe = onSnapshot(q, (snapshot) => {
      const data = snapshot.docs.map((d) => ({
        id: d.id,
        ...d.data(),
      })) as ShoppingItem[];
      setItems(data);
    });
    return unsubscribe;
  }, [familyId]);

  async function handleAdd() {
    if (!name.trim()) return;
    await addDoc(collection(db, "families", familyId, "shoppingList"), {
      name: name.trim(),
      category,
      checked: false,
      store: store.trim() || null,
      addedBy: user?.displayName || "Alguém",
      createdAt: new Date(),
    });
    setName("");
    setCategory("other");
    setStore("");
    setModalVisible(false);
  }

  async function handleToggle(item: ShoppingItem) {
    await updateDoc(doc(db, "families", familyId, "shoppingList", item.id), {
      checked: !item.checked,
    });
  }

  async function handleDelete(itemId: string) {
    Alert.alert("Remover", "Deseja remover este item?", [
      { text: "Cancelar", style: "cancel" },
      {
        text: "Remover",
        style: "destructive",
        onPress: () =>
          deleteDoc(doc(db, "families", familyId, "shoppingList", itemId)),
      },
    ]);
  }

  async function handleMoveToFridge() {
    const checked = items.filter((i) => i.checked);
    if (checked.length === 0) return;
    let expiryDate: string | null = null;
    if (moveExpiresAt.trim()) {
      const parts = moveExpiresAt.trim().split("/");
      if (parts.length === 3) {
        expiryDate = new Date(
          parseInt(parts[2]),
          parseInt(parts[1]) - 1,
          parseInt(parts[0]),
        ).toISOString();
      }
    }
    for (const item of checked) {
      await addDoc(collection(db, "families", familyId, "fridge"), {
        name: item.name,
        category: item.category,
        quantity: parseFloat(moveQuantity) || 1,
        unit: moveUnit,
        expiresAt: expiryDate,
        addedBy: user?.displayName || "Alguém",
        createdAt: new Date(),
      });
      await deleteDoc(doc(db, "families", familyId, "shoppingList", item.id));
    }
    setMoveQuantity("1");
    setMoveUnit("un");
    setMoveExpiresAt("");
    setMoveModalVisible(false);
  }

  const pending = items.filter((i) => !i.checked);
  const checked = items.filter((i) => i.checked);

  return (
    <TouchableWithoutFeedback onPress={Keyboard.dismiss}>
      <KeyboardAvoidingView
        style={styles.container}
        behavior={Platform.OS === "ios" ? "padding" : undefined}
      >
        <View style={styles.header}>
          <Text style={styles.title}>🛒 Lista de Compras</Text>
          <TouchableOpacity
            style={styles.addButton}
            onPress={() => setModalVisible(true)}
          >
            <Text style={styles.addButtonText}>+ Adicionar</Text>
          </TouchableOpacity>
        </View>

        <View style={styles.counters}>
          <Text style={styles.counterText}>{pending.length} pendentes</Text>
          {checked.length > 0 && (
            <TouchableOpacity
              style={styles.moveButton}
              onPress={() => setMoveModalVisible(true)}
            >
              <Text style={styles.moveButtonText}>
                Mover {checked.length} para geladeira
              </Text>
            </TouchableOpacity>
          )}
        </View>

        <FlatList
          data={[...pending, ...checked]}
          keyExtractor={(item) => item.id}
          keyboardShouldPersistTaps="handled"
          renderItem={({ item }) => (
            <TouchableOpacity
              style={styles.item}
              onPress={() => handleToggle(item)}
              onLongPress={() => handleDelete(item.id)}
            >
              <View
                style={[styles.checkbox, item.checked && styles.checkboxDone]}
              />
              <View style={styles.itemContent}>
                <Text
                  style={[styles.itemName, item.checked && styles.itemNameDone]}
                >
                  {item.name}
                </Text>
                <View style={styles.itemMeta}>
                  <Text style={styles.itemCategory}>
                    {CATEGORIES[item.category]?.emoji}{" "}
                    {CATEGORIES[item.category]?.label}
                  </Text>
                  {item.store && (
                    <Text style={styles.itemStore}>📍 {item.store}</Text>
                  )}
                  <Text style={styles.itemBy}>por {item.addedBy}</Text>
                </View>
              </View>
            </TouchableOpacity>
          )}
          ListEmptyComponent={
            <Text style={styles.empty}>Nenhum item na lista</Text>
          }
        />

        {/* Modal adicionar item */}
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
                          onPress={() => setCategory(cat)}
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

                    <Text style={styles.label}>Loja (opcional)</Text>
                    <TextInput
                      style={styles.input}
                      placeholder="ex: Mercadinho do João"
                      placeholderTextColor="#999"
                      value={store}
                      onChangeText={setStore}
                    />

                    <View style={styles.modalButtons}>
                      <TouchableOpacity
                        style={styles.cancelButton}
                        onPress={() => {
                          setName("");
                          setCategory("other");
                          setStore("");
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

        {/* Modal mover para geladeira */}
        <Modal visible={moveModalVisible} animationType="slide" transparent>
          <TouchableWithoutFeedback onPress={Keyboard.dismiss}>
            <View style={styles.modalOverlay}>
              <KeyboardAvoidingView
                behavior={Platform.OS === "ios" ? "padding" : "height"}
              >
                <ScrollView>
                  <View style={styles.modalContent}>
                    <Text style={styles.modalTitle}>
                      Mover {checked.length} item(s) para geladeira
                    </Text>

                    <Text style={styles.label}>Quantidade</Text>
                    <View style={styles.qtyRow}>
                      <TextInput
                        style={[styles.input, { flex: 1, marginRight: 8 }]}
                        placeholder="1"
                        placeholderTextColor="#999"
                        value={moveQuantity}
                        onChangeText={setMoveQuantity}
                        keyboardType="numeric"
                      />
                      <View style={styles.unitRow}>
                        {UNITS.map((u) => (
                          <TouchableOpacity
                            key={u}
                            style={[
                              styles.unitChip,
                              moveUnit === u && styles.unitChipActive,
                            ]}
                            onPress={() => setMoveUnit(u)}
                          >
                            <Text
                              style={[
                                styles.unitChipText,
                                moveUnit === u && styles.unitChipTextActive,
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
                      value={moveExpiresAt}
                      onChangeText={setMoveExpiresAt}
                      keyboardType="numeric"
                    />

                    <View style={styles.modalButtons}>
                      <TouchableOpacity
                        style={styles.cancelButton}
                        onPress={() => setMoveModalVisible(false)}
                      >
                        <Text style={styles.cancelText}>Cancelar</Text>
                      </TouchableOpacity>
                      <TouchableOpacity
                        style={styles.saveButton}
                        onPress={handleMoveToFridge}
                      >
                        <Text style={styles.saveText}>Mover</Text>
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
    marginBottom: 12,
  },
  title: { fontSize: 26, fontWeight: "bold", color: "#333" },
  addButton: {
    backgroundColor: "#4CAF50",
    borderRadius: 10,
    paddingHorizontal: 14,
    paddingVertical: 8,
  },
  addButtonText: { color: "#fff", fontWeight: "bold", fontSize: 14 },
  counters: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 16,
  },
  counterText: { color: "#999", fontSize: 13 },
  moveButton: {
    backgroundColor: "#1565C0",
    borderRadius: 8,
    paddingHorizontal: 12,
    paddingVertical: 6,
  },
  moveButtonText: { color: "#fff", fontSize: 13, fontWeight: "600" },
  item: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#fff",
    borderRadius: 12,
    padding: 14,
    marginBottom: 10,
    borderWidth: 1,
    borderColor: "#eee",
    gap: 12,
  },
  checkbox: {
    width: 24,
    height: 24,
    borderRadius: 12,
    borderWidth: 2,
    borderColor: "#4CAF50",
  },
  checkboxDone: { backgroundColor: "#4CAF50" },
  itemContent: { flex: 1 },
  itemName: { fontSize: 16, color: "#333" },
  itemNameDone: { textDecorationLine: "line-through", color: "#aaa" },
  itemMeta: { flexDirection: "row", flexWrap: "wrap", gap: 6, marginTop: 4 },
  itemCategory: { fontSize: 12, color: "#666" },
  itemStore: { fontSize: 12, color: "#1565C0" },
  itemBy: { fontSize: 12, color: "#999" },
  empty: { textAlign: "center", color: "#aaa", marginTop: 60, fontSize: 16 },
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
