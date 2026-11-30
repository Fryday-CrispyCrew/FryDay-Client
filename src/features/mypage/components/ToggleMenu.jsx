import {View, Pressable} from "react-native";
import AppText from "../../../shared/components/AppText";

export default function ToggleMenu({
                                       title,
                                       content,
                                       value,
                                       onToggle,
                                       disabled = false,
                                   }) {
    return (
        <View className="py-3">
            <View className="flex-row justify-between items-center gap-2">
                <View style={{ flex: 1 }}>
                    <AppText variant="L500" className="text-bk">
                        {title}
                    </AppText>
                    <AppText variant="M400" className="text-gr500 py-1">
                        {content}
                    </AppText>
                </View>

                <Pressable
                    accessibilityRole="switch"
                    accessibilityState={{ checked: !!value, disabled }}
                    accessibilityLabel={title}
                    disabled={disabled}
                    style={{ flexShrink: 0 }}
                    onPress={() => {
                        if (disabled) return;
                        onToggle?.(!value);
                    }}
                    className={`w-16 h-8 rounded-full px-1 justify-center ${
                        value ? "bg-or" : "bg-gr300"
                    } ${disabled ? "opacity-40" : ""}`}
                >
                    <View
                        className={`w-6 h-6 rounded-full bg-white ${
                            value ? "self-end" : "self-start"
                        }`}
                    />
                </Pressable>
            </View>
        </View>
    );
}
