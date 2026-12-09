# Documentation

Start with the guide that matches what you are doing.

| I want to…                                               | Read                                                                                                             |
| -------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------- |
| Change the words, events, dates, photos or tees          | [editing-content.md](editing-content.md)                                                                         |
| Understand how the site and its 3D world fit together    | [how-it-works.md](how-it-works.md)                                                                               |
| Add a page or an exhibit, tune the menu, change the look | [recipes.md](recipes.md)                                                                                         |
| Keep it fast, or measure whether a change made it slower | [how-it-works.md#performance](how-it-works.md#performance)                                                       |
| Find which file does what                                | [`src/lib/scene/README.md`](../src/lib/scene/README.md), [`src/lib/world/README.md`](../src/lib/world/README.md) |

The code itself is commented throughout: every file starts by saying what it is for,
and the comments explain _why_ things are as they are. Many measures were matched to the
fest's key art render by measurement. Read the comment before changing a number.

## Design mockups

`docs/mockups/` holds the design mockups and the v7 lab the site was built from
(`pnpm mockups`). They are not deployed; [mockups/README.md](mockups/README.md)
describes them.
