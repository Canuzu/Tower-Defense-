package com.gloopguardians.game;

import android.app.Activity;
import android.content.Intent;

import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import com.google.android.gms.games.PlayGames;
import com.google.android.gms.games.PlayGamesSdk;
import com.google.android.gms.games.SnapshotsClient;
import com.google.android.gms.games.snapshot.Snapshot;
import com.google.android.gms.games.snapshot.SnapshotMetadataChange;

import java.nio.charset.StandardCharsets;

/**
 * Google Play Games (achievements, leaderboards) and the Play Games saved-game slot for Star Bandits.
 * JS side: src/platform/gameServices.ts. Nothing happens until the Play Games project id is set in
 * res/values/strings.xml (game_services_project_id); every call then resolves quietly, so the game never
 * depends on it. Setup: docs/GAME-SERVICES.md.
 */
@CapacitorPlugin(name = "StarBanditsGames")
public class StarBanditsGamesPlugin extends Plugin {
    private static final String SLOT = "star-bandits-profile";
    private static final int RC_UI = 9301;
    private boolean ready = false;

    @Override
    public void load() {
        String id = getContext().getString(R.string.game_services_project_id);
        if (id != null && !id.trim().isEmpty()) {
            PlayGamesSdk.initialize(getContext());
            ready = true;
        }
    }

    private Activity act() {
        return getActivity();
    }

    @PluginMethod
    public void signIn(PluginCall call) {
        if (!ready) {
            JSObject r = new JSObject();
            r.put("signedIn", false);
            call.resolve(r);
            return;
        }
        PlayGames.getGamesSignInClient(act()).isAuthenticated().addOnCompleteListener(t -> {
            boolean ok = t.isSuccessful() && t.getResult() != null && t.getResult().isAuthenticated();
            if (ok) {
                resolveSignedIn(call);
                return;
            }
            // not signed in automatically: one explicit try (shows the Play Games sheet)
            PlayGames.getGamesSignInClient(act()).signIn().addOnCompleteListener(t2 -> {
                if (t2.isSuccessful() && t2.getResult() != null && t2.getResult().isAuthenticated()) {
                    resolveSignedIn(call);
                } else {
                    JSObject r = new JSObject();
                    r.put("signedIn", false);
                    call.resolve(r);
                }
            });
        });
    }

    private void resolveSignedIn(PluginCall call) {
        PlayGames.getPlayersClient(act()).getCurrentPlayer().addOnCompleteListener(p -> {
            JSObject r = new JSObject();
            r.put("signedIn", true);
            if (p.isSuccessful() && p.getResult() != null) r.put("name", p.getResult().getDisplayName());
            call.resolve(r);
        });
    }

    @PluginMethod
    public void unlockAchievement(PluginCall call) {
        String id = call.getString("id");
        if (ready && id != null) PlayGames.getAchievementsClient(act()).unlock(id);
        call.resolve();
    }

    @PluginMethod
    public void submitScore(PluginCall call) {
        String lb = call.getString("leaderboard");
        Integer score = call.getInt("score");
        if (ready && lb != null && score != null) PlayGames.getLeaderboardsClient(act()).submitScore(lb, score);
        call.resolve();
    }

    @PluginMethod
    public void showAchievements(PluginCall call) {
        if (!ready) {
            call.reject("not set up");
            return;
        }
        PlayGames.getAchievementsClient(act()).getAchievementsIntent().addOnCompleteListener(t -> show(call, t.isSuccessful() ? t.getResult() : null));
    }

    @PluginMethod
    public void showLeaderboards(PluginCall call) {
        if (!ready) {
            call.reject("not set up");
            return;
        }
        String lb = call.getString("leaderboard");
        if (lb != null) {
            PlayGames.getLeaderboardsClient(act()).getLeaderboardIntent(lb).addOnCompleteListener(t -> show(call, t.isSuccessful() ? t.getResult() : null));
        } else {
            PlayGames.getLeaderboardsClient(act()).getAllLeaderboardsIntent().addOnCompleteListener(t -> show(call, t.isSuccessful() ? t.getResult() : null));
        }
    }

    private void show(PluginCall call, Intent intent) {
        if (intent == null) {
            call.reject("not available");
            return;
        }
        act().startActivityForResult(intent, RC_UI);
        call.resolve();
    }

    @PluginMethod
    public void cloudLoad(PluginCall call) {
        if (!ready) {
            call.resolve(nullData());
            return;
        }
        PlayGames.getSnapshotsClient(act()).open(SLOT, true, SnapshotsClient.RESOLUTION_POLICY_MOST_RECENTLY_MODIFIED).addOnCompleteListener(t -> {
            try {
                if (!t.isSuccessful() || t.getResult() == null || t.getResult().isConflict()) {
                    call.resolve(nullData());
                    return;
                }
                Snapshot s = t.getResult().getData();
                byte[] bytes = s.getSnapshotContents().readFully();
                PlayGames.getSnapshotsClient(act()).discardAndClose(s);
                JSObject r = new JSObject();
                if (bytes == null || bytes.length == 0) r.put("data", JSObject.NULL);
                else r.put("data", new String(bytes, StandardCharsets.UTF_8));
                call.resolve(r);
            } catch (Exception e) {
                call.resolve(nullData());
            }
        });
    }

    @PluginMethod
    public void cloudSave(PluginCall call) {
        String data = call.getString("data");
        if (!ready || data == null) {
            call.resolve();
            return;
        }
        SnapshotsClient client = PlayGames.getSnapshotsClient(act());
        client.open(SLOT, true, SnapshotsClient.RESOLUTION_POLICY_MOST_RECENTLY_MODIFIED).addOnCompleteListener(t -> {
            try {
                if (!t.isSuccessful() || t.getResult() == null || t.getResult().isConflict()) {
                    call.resolve();
                    return;
                }
                Snapshot s = t.getResult().getData();
                s.getSnapshotContents().writeBytes(data.getBytes(StandardCharsets.UTF_8));
                SnapshotMetadataChange change = new SnapshotMetadataChange.Builder().setDescription("Star Bandits").build();
                client.commitAndClose(s, change).addOnCompleteListener(c -> call.resolve());
            } catch (Exception e) {
                call.resolve();
            }
        });
    }

    private static JSObject nullData() {
        JSObject r = new JSObject();
        r.put("data", JSObject.NULL);
        return r;
    }
}
