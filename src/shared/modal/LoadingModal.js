import { useAppColorScheme as useColorScheme } from "../styles/themePreference";
import React from "react";
import {View, Image} from "react-native";
import BaseModal from "../components/modal/BaseModal";

export default function LoadingModal({ visible }) {
    const isDark = useColorScheme() === "dark";
    return (
        <BaseModal hideCard
            visible={!!visible}
            title=""
            showClose={false}
            onRequestClose={() => {}}
            onBackdropPress={() => {}}
        >
            <View style={styles.overlay}>
                <Image
                    source={isDark ? require("../assets/png/Loading_dark.png") : require("../assets/png/Loading.png")}
                    style={styles.image}
                    resizeMode="contain"
                />
            </View>
        </BaseModal>
    );
}

const styles = {
    overlay: {
        position: "absolute",
        alignItems: "center",
        justifyContent: "center",
    },
    image: {
        width: 220,
        height: 220,
    },
};
